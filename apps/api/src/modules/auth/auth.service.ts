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
import { Throttle } from '@nestjs/throttler';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { EmailService } from '../notifications/email.service';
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
import { AuthResponseDto } from './dto/auth-response.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

interface JwtPayload {
  sub: string;
  email: string;
  roles: string[];
  permissions: string[];
  tenantId: string;
  type: 'access' | 'refresh';
  jti: string;
  familyId: string;
}

interface MfaChallenge {
  userId: string;
  secret: string;
  expiresAt: Date;
}

// In-memory MFA challenge store (production: use Redis with TTL)
export const mfaChallenges = new Map<string, MfaChallenge>();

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
    private emailService: EmailService
  ) {}

  // ------------------------------------------------------------------
  // Registration
  // ------------------------------------------------------------------
  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const existing = await this.userRepo.findOne({
      where: { email: dto.email },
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
      const tenantId = '00000000-0000-0000-0000-000000000001';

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
      throw new UnauthorizedException(`Account is locked until ${user.lockedUntil.toISOString()}`);
    }

    // Check active status
    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    // Reset failed attempts on successful login
    await this.userRepo.update(user.id, {
      failedLoginAttempts: 0,
      lockedUntil: undefined,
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
  async verifyMfa(mfaChallengeId: string, totpCode: string): Promise<AuthResponseDto> {
    const challenge = mfaChallenges.get(mfaChallengeId);
    if (!challenge) {
      throw new BadRequestException('Invalid or expired MFA challenge');
    }
    if (new Date() > challenge.expiresAt) {
      mfaChallenges.delete(mfaChallengeId);
      throw new BadRequestException('MFA challenge has expired');
    }

    const user = await this.userRepo.findOne({
      where: { id: challenge.userId },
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
    await this.userRepo.update(userId, { mfaEnabled: false, mfaSecret: undefined });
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

    if (payload?.type !== 'refresh') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // The supplied refresh token must match a stored, active session hash.
    const sessions = await this.sessionRepo.find({
      where: { userId: payload.sub },
    });
    let matchedSession: Session | undefined;
    for (const session of sessions) {
      if (!session.isValid) continue;
      if (await this.comparePassword(refreshToken, session.refreshTokenHash)) {
        matchedSession = session;
        break;
      }
    }
    if (!matchedSession) {
      throw new UnauthorizedException('Session not found or revoked');
    }

    // JTI validation: the refresh token's jti must match the session's stored jti.
    // If they differ, the token was already rotated (reuse detected).
    if (matchedSession.jti && matchedSession.jti !== payload.jti) {
      // Token reuse detected — revoke all sessions for this user
      await this.sessionRepo.delete({ userId: payload.sub });
      this.logger.warn(
        `Token reuse detected for user ${payload.sub} — all sessions revoked`
      );
      throw new UnauthorizedException('Token reuse detected — sessions revoked');
    }

    // Family validation: the token's familyId must match the session's familyId.
    // A mismatch means a token from a different login session is being used
    // (possible cross-session token theft).
    if (
      matchedSession.tokenFamilyId &&
      payload.familyId &&
      matchedSession.tokenFamilyId !== payload.familyId
    ) {
      // Cross-family token usage — revoke all sessions for this user
      await this.sessionRepo.delete({ userId: payload.sub });
      this.logger.warn(
        `Cross-family token usage detected for user ${payload.sub} — all sessions revoked`
      );
      throw new UnauthorizedException('Invalid token family — sessions revoked');
    }

    const user = await this.userRepo.findOne({
      where: { id: payload.sub },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or deactivated');
    }

    // Rotate this session only (other devices stay logged in).
    await this.sessionRepo.delete({ id: matchedSession.id });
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

  /**
   * Revokes only the session that issued the supplied refresh token.
   * Invalid/expired tokens are ignored (cookies are still cleared by the controller).
   */
  async logoutSession(refreshToken?: string): Promise<{ success: boolean }> {
    if (!refreshToken) return { success: true };
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get('jwt.refreshSecret'),
      });
      if (payload?.type !== 'refresh' || !payload?.sub) return { success: true };

      const sessions = await this.sessionRepo.find({
        where: { userId: payload.sub },
      });
      for (const session of sessions) {
        if (await this.comparePassword(refreshToken, session.refreshTokenHash)) {
          await this.sessionRepo.delete({ id: session.id });
          this.logger.log(`Session ${session.id} logged out for user: ${payload.sub}`);
          break;
        }
      }
    } catch {
      // Ignore invalid/expired token on logout.
    }
    return { success: true };
  }

  // ------------------------------------------------------------------
  // Change Password
  // ------------------------------------------------------------------
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<{ success: boolean }> {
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
  // Password Reset
  // ------------------------------------------------------------------
  private passwordResetTokens = new Map<string, { userId: string; expiresAt: Date }>();

  async requestPasswordReset(email: string) {
    const user = await this.userRepo.findOne({
      where: { email },
    });
    if (!user || !user.passwordHash) {
      // Don't reveal whether the email exists
      return { success: true, message: 'If an account exists, a reset link has been sent.' };
    }

    const token = require('crypto').randomBytes(32).toString('hex');
    this.passwordResetTokens.set(token, {
      userId: user.id,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    });

    // Cleanup old tokens
    if (this.passwordResetTokens.size > 10000) {
      const firstKey = this.passwordResetTokens.keys().next().value;
      this.passwordResetTokens.delete(firstKey);
    }

    await this.emailService.sendEmail({
      to: email,
      subject: 'Password Reset Request',
      text: `You requested a password reset. Use this token: ${token}`,
      html: `<p>Use this token to reset your password: <strong>${token}</strong></p>`,
    });

    this.logger.log(`Password reset requested for user: ${user.id}`);
    return { success: true, message: 'If an account exists, a reset link has been sent.' };
  }

  async confirmPasswordReset(token: string, newPassword: string) {
    const resetData = this.passwordResetTokens.get(token);
    if (!resetData) {
      throw new BadRequestException('Invalid or expired reset token');
    }
    if (new Date() > resetData.expiresAt) {
      this.passwordResetTokens.delete(token);
      throw new BadRequestException('Reset token has expired');
    }

    const user = await this.userRepo.findOne({ where: { id: resetData.userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const newHash = await this.hashPassword(newPassword);
    await this.userRepo.update(user.id, { passwordHash: newHash });
    this.passwordResetTokens.delete(token);

    // Revoke all sessions on password reset
    await this.sessionRepo.delete({ userId: user.id });

    this.logger.log(`Password reset confirmed for user: ${user.id}`);
    return { success: true };
  }

  // ------------------------------------------------------------------
  // Email Verification
  // ------------------------------------------------------------------
  private emailVerificationTokens = new Map<string, { userId: string; expiresAt: Date }>();

  async verifyEmail(token: string) {
    const verificationData = this.emailVerificationTokens.get(token);
    if (!verificationData) {
      throw new BadRequestException('Invalid or expired verification token');
    }
    if (new Date() > verificationData.expiresAt) {
      this.emailVerificationTokens.delete(token);
      throw new BadRequestException('Verification token has expired');
    }

    const user = await this.userRepo.findOne({ where: { id: verificationData.userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.userRepo.update(user.id, { isVerified: true });
    this.emailVerificationTokens.delete(token);

    this.logger.log(`Email verified for user: ${user.id}`);
    return { success: true };
  }

  // ------------------------------------------------------------------
  // Validate User (used by LocalStrategy)
  // ------------------------------------------------------------------
  async validateUser(email: string, password: string): Promise<User | null> {
    const user = await this.userRepo.findOne({
      where: { email },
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
        this.logger.warn(`Account locked: ${user.email} after ${attempts} failed attempts`);
      }
      await this.userRepo.update(user.id, update);
      return null;
    }

    return user;
  }

  // ------------------------------------------------------------------
  // User Management (admin)
  // ------------------------------------------------------------------
  async listUsers(tenantId: string) {
    const users = await this.userRepo.find({
      where: { tenantId },
      select: [
        'id',
        'email',
        'firstName',
        'lastName',
        'isActive',
        'mfaEnabled',
        'lastLoginAt',
        'createdAt',
        'updatedAt',
      ],
      order: { createdAt: 'DESC' },
    });

    // Enrich with roles
    const result = [];
    for (const u of users) {
      const userRoles = await this.userRoleRepo.find({
        where: { userId: u.id, tenantId },
        relations: ['role'],
      });
      result.push({
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        fullName: u.fullName,
        roles: userRoles.map((ur) => ur.role?.name ?? ''),
        isActive: u.isActive,
        mfaEnabled: u.mfaEnabled,
        lastLoginAt: u.lastLoginAt,
        tenantId: u.tenantId,
      });
    }
    return result;
  }

  async createUser(
    dto: { email: string; password: string; firstName: string; lastName: string },
    tenantId: string,
    createdBy: string
  ) {
    const existing = await this.userRepo.findOne({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('User with this email already exists');
    }

    const passwordHash = await this.hashPassword(dto.password);
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const user = this.userRepo.create({
        tenantId,
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        isVerified: true,
        isActive: true,
        mfaEnabled: false,
        failedLoginAttempts: 0,
      });

      const savedUser = await queryRunner.manager.save(user);

      // Assign requester role by default
      const requesterRole = await this.roleRepo.findOne({
        where: { name: 'requester', isSystem: true },
      });
      if (requesterRole) {
        await queryRunner.manager.save(UserRole, {
          userId: savedUser.id,
          roleId: requesterRole.id,
          tenantId,
          assignedAt: new Date(),
          assignedBy: createdBy,
        });
      }

      await queryRunner.commitTransaction();
      return { success: true, userId: savedUser.id };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    }
  }

  async updateUser(id: string, dto: { isActive?: boolean }, tenantId: string) {
    const user = await this.userRepo.findOne({
      where: { id, tenantId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (dto.isActive !== undefined) {
      user.isActive = dto.isActive;
      await this.userRepo.update(id, { isActive: dto.isActive });
    }

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Get User Profile with Roles and Permissions
  // ------------------------------------------------------------------
  async getProfile(userId: string) {
    const user = await this.userRepo.findOne({
      where: { id: userId },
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
        rolePermissions.map((rp) => rp.permission?.key).filter((k): k is string => k !== undefined)
      ),
    ];

    const roles = userRoles.map((ur) => ur.role?.name ?? '');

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

  private async issueTokensAndSession(user: User): Promise<AuthResponseDto> {
    const profile = await this.getProfile(user.id);

    const jti = randomUUID();
    const familyId = randomUUID();

    const accessPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      roles: profile.roles,
      permissions: profile.permissions,
      tenantId: user.tenantId,
      type: 'access',
      jti,
      familyId,
    };

    const refreshPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      roles: profile.roles,
      permissions: profile.permissions,
      tenantId: user.tenantId,
      type: 'refresh',
      jti: randomUUID(), // separate JTI for refresh token
      familyId,
    };

    const accessToken = this.jwtService.sign(accessPayload, {
      secret: this.config.get('jwt.accessSecret'),
      expiresIn: this.config.get('jwt.accessTtl'),
      issuer: 'itsm-api',
      jwtid: jti,
    });

    const refreshToken = this.jwtService.sign(refreshPayload, {
      secret: this.config.get('jwt.refreshSecret'),
      expiresIn: this.config.get('jwt.refreshTtl'),
      issuer: 'itsm-api',
      jwtid: refreshPayload.jti,
    });

    // Store session with token family tracking
    const refreshHash = await this.hashPassword(refreshToken);
    await this.sessionRepo.save({
      userId: user.id,
      refreshTokenHash: refreshHash,
      tokenFamilyId: familyId,
      jti: refreshPayload.jti,
      expiresAt: new Date(
        Date.now() + this.parseTtl(this.config.get('jwt.refreshTtl') ?? '7d')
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
    return val * (multipliers[unit as keyof typeof multipliers] || 86400000);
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
