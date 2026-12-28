/**
 * AuthService — core authentication business logic.
 * Handles registration, login, MFA, token refresh, logout, and password changes.
 */
import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { Permission } from './entities/permission.entity';
import { UserRole } from './entities/user-role.entity';
import { RolePermission } from './entities/role-permission.entity';
import { Session } from './entities/session.entity';
import { MfaService } from './services/mfa.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { VerifyMfaDto } from './dto/verify-mfa.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

interface JwtPayload {
  sub: string;
  email: string;
  roles: string[];
  permissions: string[];
  tenantId: string;
}

interface MfaChallenge {
  userId: string;
  secret: string;
  expiresAt: Date;
}

// In-memory MFA challenge store (production: use Redis with TTL)
const mfaChallenges = new Map<string, MfaChallenge>();

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(Role) private roleRepo: Repository<Role>,
    @InjectRepository(Permission) private permRepo: Repository<Permission>,
    @InjectRepository(UserRole) private userRoleRepo: Repository<UserRole>,
    @InjectRepository(RolePermission) private rolePermRepo: Repository<RolePermission>,
    @InjectRepository(Session) private sessionRepo: Repository<Session>,
    private jwtService: JwtService,
    private config: ConfigService,
    private dataSource: DataSource,
    private mfaService: MfaService,
  ) {}

  // ------------------------------------------------------------------
  // Registration
  // ------------------------------------------------------------------
  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const existing = await this.userRepo.findOne({
      where: { email: dto.email, deletedAt: null },
    });
    if (existing) {
      throw new ConflictException('User with this email already exists');
    }

    const passwordHash = await this.hashPassword(dto.password);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Get default tenant (create if not exists) — for dev, use a default tenant
      let tenantId = '00000000-0000-0000-0000-000000000001';

      const user = this.userRepo.create({
        tenantId,
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        isVerified: false,
        isActive: true,
        mfaEnabled: false,
        failedLoginAttempts: 0,
      });

      const savedUser = await queryRunner.manager.save(user);

      // Assign default 'requester' role
      const requesterRole = await this.roleRepo.findOne({
        where: { name: 'requester', isSystem: true },
      });
      if (requesterRole) {
        await queryRunner.manager.save(UserRole, {
          userId: savedUser.id,
          roleId: requesterRole.id,
          tenantId,
          assignedAt: new Date(),
        });
      }

      await queryRunner.commitTransaction();

      this.logger.log(`User registered: ${savedUser.id} (${dto.email})`);

      return this.buildAuthResponse(savedUser);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    }
  }

  // ------------------------------------------------------------------
  // Login
  // ------------------------------------------------------------------
  async login(user: User): Promise<AuthResponseDto> {
    // Check account lockout
    if (user.lockedUntil && new Date() < user.lockedUntil) {
      throw new UnauthorizedException(
        `Account is locked until ${user.lockedUntil.toISOString()}`,
      );
    }

    // Check active status
    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    // Reset failed attempts on successful login
    await this.userRepo.update(user.id, {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    });

    // If MFA is required, issue a challenge instead of tokens
    if (user.mfaEnabled) {
      const challengeId = this.createMfaChallenge(user);
      return {
        accessToken: '',
        refreshToken: '',
        user: this.userSummary(user),
        permissions: [],
        tenant: { id: user.tenantId },
        requiresMfa: true,
        mfaChallengeId: challengeId,
      } as any;
    }

    return this.issueTokensAndSession(user);
  }

  // ------------------------------------------------------------------
  // MFA Verify
  // ------------------------------------------------------------------
  async verifyMfa(
    mfaChallengeId: string,
    totpCode: string,
  ): Promise<AuthResponseDto> {
    const challenge = mfaChallenges.get(mfaChallengeId);
    if (!challenge) {
      throw new BadRequestException('Invalid or expired MFA challenge');
    }
    if (new Date() > challenge.expiresAt) {
      mfaChallenges.delete(mfaChallengeId);
      throw new BadRequestException('MFA challenge has expired');
    }

    const user = await this.userRepo.findOne({
      where: { id: challenge.userId, deletedAt: null },
    });
    if (!user || !user.mfaSecret) {
      throw new UnauthorizedException('MFA not configured for this user');
    }

    const valid = this.mfaService.verifyToken(totpCode, user.mfaSecret);
    if (!valid) {
      throw new UnauthorizedException('Invalid TOTP code');
    }

    mfaChallenges.delete(mfaChallengeId);
    return this.issueTokensAndSession(user);
  }

  // ------------------------------------------------------------------
  // MFA Enable / Disable
  // ------------------------------------------------------------------
  async enableMfa(userId: string, totpCode: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    if (!user.mfaSecret) {
      throw new BadRequestException('MFA secret not generated. Request setup first.');
    }

    const valid = this.mfaService.verifyToken(totpCode, user.mfaSecret);
    if (!valid) {
      throw new UnauthorizedException('Invalid TOTP code');
    }

    await this.userRepo.update(userId, { mfaEnabled: true });
    this.logger.log(`MFA enabled for user: ${userId}`);
    return { success: true };
  }

  async generateMfaSetup(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const { secret, otpauthUrl } = this.mfaService.generateSecret(user.email);
    const qrCode = await this.mfaService.generateQrCode(otpauthUrl);

    // Store secret but don't enable yet (user must verify first)
    await this.userRepo.update(userId, { mfaSecret: secret });

    return { secret, qrCode, otpauthUrl };
  }

  async disableMfa(userId: string) {
    await this.userRepo.update(userId, { mfaEnabled: false, mfaSecret: null });
    this.logger.log(`MFA disabled for user: ${userId}`);
    return { success: true };
  }

  // ------------------------------------------------------------------
  // Token Refresh
  // ------------------------------------------------------------------
  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    let payload: any;
    try {
      payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Verify session exists and is valid
    const session = await this.sessionRepo.findOne({
      where: { userId: payload.sub },
    });
    if (!session || !session.isValid) {
      throw new UnauthorizedException('Session not found or revoked');
    }

    const user = await this.userRepo.findOne({
      where: { id: payload.sub, deletedAt: null },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or deactivated');
    }

    // Rotate refresh token
    await this.sessionRepo.delete({ userId: user.id });
    return this.issueTokensAndSession(user);
  }

  // ------------------------------------------------------------------
  // Logout
  // ------------------------------------------------------------------
  async logout(userId: string): Promise<{ success: boolean }> {
    await this.sessionRepo.delete({ userId });
    this.logger.log(`User logged out: ${userId}`);
    return { success: true };
  }

  // ------------------------------------------------------------------
  // Change Password
  // ------------------------------------------------------------------
  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ success: boolean }> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (!user.passwordHash) {
      throw new BadRequestException('No password set for this account (SSO user)');
    }

    const valid = await this.comparePassword(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const newHash = await this.hashPassword(dto.newPassword);
    await this.userRepo.update(userId, { passwordHash: newHash });

    // Revoke all sessions on password change (force re-login)
    await this.sessionRepo.delete({ userId });

    this.logger.log(`Password changed for user: ${userId}`);
    return { success: true };
  }

  // ------------------------------------------------------------------
  // Validate User (used by LocalStrategy)
  // ------------------------------------------------------------------
  async validateUser(email: string, password: string): Promise<User | null> {
    const user = await this.userRepo.findOne({
      where: { email, deletedAt: null },
    });
    if (!user) return null;

    // Check lockout
    if (user.lockedUntil && new Date() < user.lockedUntil) {
      return null;
    }

    if (!user.passwordHash) return null;

    const valid = await this.comparePassword(password, user.passwordHash);
    if (!valid) {
      // Increment failed attempts
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const update: any = { failedLoginAttempts: attempts };
      if (attempts >= MAX_FAILED_ATTEMPTS) {
        update.lockedUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000);
        this.logger.warn(
          `Account locked: ${user.email} after ${attempts} failed attempts`,
        );
      }
      await this.userRepo.update(user.id, update);
      return null;
    }

    return user;
  }

  // ------------------------------------------------------------------
  // Get User Profile with Roles and Permissions
  // ------------------------------------------------------------------
  async getProfile(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId, deletedAt: null },
      relations: ['roles'],
    });
    if (!user) throw new NotFoundException('User not found');

    // Load roles with permissions
    const userRoles = await this.userRoleRepo.find({
      where: { userId: user.id },
      relations: ['role'],
    });

    const roleIds = userRoles.map((ur) => ur.roleId);
    const rolePermissions = await this.rolePermRepo.find({
      where: roleIds.map((id) => ({ roleId: id })),
      relations: ['permission'],
    });

    const permissions = [
      ...new Set(
        rolePermissions.map((rp) => rp.permission.key),
      ),
    ];

    const roles = userRoles.map((ur) => ur.role.name);

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      fullName: user.fullName,
      roles,
      permissions,
      tenantId: user.tenantId,
      isVerified: user.isVerified,
      mfaEnabled: user.mfaEnabled,
    };
  }

  // ------------------------------------------------------------------
  // Private helpers
  // ------------------------------------------------------------------
  private createMfaChallenge(user: User): string {
    const challengeId = require('crypto').randomUUID();
    mfaChallenges.set(challengeId, {
      userId: user.id,
      secret: user.mfaSecret!,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 min TTL
    });
    // Cleanup old challenges (simple memory management)
    if (mfaChallenges.size > 10000) {
      const firstKey = mfaChallenges.keys().next().value;
      mfaChallenges.delete(firstKey);
    }
    return challengeId;
  }

  private async issueTokensAndSession(
    user: User,
  ): Promise<AuthResponseDto> {
    const profile = await this.getProfile(user.id);

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      roles: profile.roles,
      permissions: profile.permissions,
      tenantId: user.tenantId,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.config.get('jwt.accessSecret'),
      expiresIn: this.config.get('jwt.accessTtl'),
      issuer: 'itsm-api',
    });

    const refreshToken = this.jwtService.sign(
      { sub: user.id, email: user.email },
      {
        secret: this.config.get('jwt.refreshSecret'),
        expiresIn: this.config.get('jwt.refreshTtl'),
        issuer: 'itsm-api',
      },
    );

    // Store session
    const refreshHash = await this.hashPassword(refreshToken);
    await this.sessionRepo.save({
      userId: user.id,
      refreshTokenHash: refreshHash,
      expiresAt: new Date(
        Date.now() + this.parseTtl(this.config.get('jwt.refreshTtl')),
      ),
    });

    return {
      accessToken,
      refreshToken,
      user: profile,
      permissions: profile.permissions,
      tenant: { id: user.tenantId },
      requiresMfa: false,
    };
  }

  private userSummary(user: User) {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      fullName: user.fullName,
      tenantId: user.tenantId,
      mfaEnabled: user.mfaEnabled,
    };
  }

  async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(12);
    return bcrypt.hash(password, salt);
  }

  async comparePassword(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }

  private parseTtl(ttl: string): number {
    const match = ttl.match(/^(\d+)([mhd])$/);
    if (!match) return 7 * 24 * 60 * 60 * 1000;
    const val = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers = { m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
    return val * (multipliers[unit] || 86400000);
  }

  private buildAuthResponse(user: User): AuthResponseDto {
    return {
      accessToken: '',
      refreshToken: '',
      user: this.userSummary(user),
      permissions: [],
      tenant: { id: user.tenantId },
      requiresMfa: false,
    } as AuthResponseDto;
  }
}
