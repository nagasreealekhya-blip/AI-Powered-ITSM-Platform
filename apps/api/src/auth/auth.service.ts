import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash } from 'crypto';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../database/prisma.service';
import { env } from '../config/env';
import { DEFAULT_TENANT_ID, permissionsForRole } from '@resolveiq/shared';
import type { AuthUser } from '../common/auth-user';
import type { LoginDto, RegisterDto } from './dto/auth.dto';
import { buildOtpauthUrl, generateMfaSecret, verifyTotp } from './totp';
import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  isRecoveryCodeFormat,
  parseRecoveryHashes,
  recoveryCodeMatches,
} from './mfa-crypto';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

const SAFE_USER_SELECT = {
  id: true,
  tenantId: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  status: true,
  phone: true,
  jobTitle: true,
  departmentId: true,
  teamId: true,
  avatarUrl: true,
  mfaEnabled: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private signTokens(user: {
    id: string;
    email: string;
    role: string;
    tenantId: string;
    firstName?: string | null;
    lastName?: string | null;
  }): TokenPair {
    const base = {
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
    };
    const accessToken = this.jwt.sign(base, {
      secret: env.JWT_ACCESS_SECRET,
      expiresIn: env.JWT_ACCESS_TTL as any,
    });
    const refreshToken = this.jwt.sign(base, {
      secret: env.JWT_REFRESH_SECRET,
      expiresIn: env.JWT_REFRESH_TTL as any,
    });
    return { accessToken, refreshToken, expiresIn: env.JWT_ACCESS_TTL };
  }

  private async persistRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.prisma.refreshToken.create({
      data: { userId, tokenHash: this.hashToken(refreshToken), expiresAt },
    });
  }

  async register(dto: RegisterDto, meta?: { ip?: string; userAgent?: string }) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (existing) throw new ConflictException('An account with this email already exists');

    const passwordHash = await bcrypt.hash(dto.password, env.BCRYPT_ROUNDS);
    const user = await this.prisma.user.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        email: dto.email.toLowerCase(),
        passwordHash,
        firstName: dto.firstName ?? null,
        lastName: dto.lastName ?? null,
        role: 'END_USER', // never trust a client-supplied role on public registration
        status: 'ACTIVE',
      },
      select: SAFE_USER_SELECT,
    });

    const tokens = this.signTokens(user);
    await this.persistRefreshToken(user.id, tokens.refreshToken);
    await this.prisma.loginHistory.create({
      data: { userId: user.id, email: user.email, success: true, ip: meta?.ip, userAgent: meta?.userAgent },
    });
    this.logger.log(`New user registered: ${user.email}`);
    return { user: this.withPermissions(user), ...tokens };
  }

  async login(dto: LoginDto, meta?: { ip?: string; userAgent?: string }) {
    const email = dto.email.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user) {
      await this.prisma.loginHistory.create({
        data: { email, success: false, reason: 'UNKNOWN_EMAIL', ip: meta?.ip, userAgent: meta?.userAgent },
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      await this.prisma.loginHistory.create({
        data: { userId: user.id, email, success: false, reason: 'BAD_PASSWORD', ip: meta?.ip, userAgent: meta?.userAgent },
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException(`Account is ${user.status.toLowerCase()}. Contact an administrator.`);
    }

    // TOTP second factor (or a single-use recovery code). A missing code
    // returns an explicit challenge so the UI can reveal the code input.
    if (user.mfaEnabled) {
      if (!dto.mfaCode) {
        return { mfaRequired: true as const };
      }
      if (!this.verifyMfaChallenge(user, dto.mfaCode, true)) {
        await this.prisma.loginHistory.create({
          data: { userId: user.id, email, success: false, reason: 'BAD_MFA', ip: meta?.ip, userAgent: meta?.userAgent },
        });
        throw new UnauthorizedException('Invalid or expired authentication code');
      }
    }

    const tokens = this.signTokens(user);
    await this.persistRefreshToken(user.id, tokens.refreshToken);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date(), lastLoginIp: meta?.ip ?? null },
    });
    await this.prisma.loginHistory.create({
      data: { userId: user.id, email, success: true, ip: meta?.ip, userAgent: meta?.userAgent },
    });

    const safeUser = await this.prisma.user.findUnique({ where: { id: user.id }, select: SAFE_USER_SELECT });
    return { user: this.withPermissions(safeUser), ...tokens };
  }

  async refresh(refreshToken: string): Promise<TokenPair & { user: unknown }> {
    let payload: any;
    try {
      payload = this.jwt.verify(refreshToken, { secret: env.JWT_REFRESH_SECRET });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findFirst({
      where: { tokenHash, userId: payload.sub, revokedAt: null },
    });
    if (!stored || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh session expired. Please sign in again.');
    }

    // Rotate: revoke the presented token, issue a new pair.
    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub }, select: SAFE_USER_SELECT });
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException('Account unavailable');

    const tokens = this.signTokens(user);
    await this.persistRefreshToken(user.id, tokens.refreshToken);
    return { user: this.withPermissions(user), ...tokens };
  }

  async logout(refreshToken?: string): Promise<{ success: true }> {
    if (refreshToken) {
      const tokenHash = this.hashToken(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  async me(authUser: AuthUser) {
    const user = await this.prisma.user.findUnique({
      where: { id: authUser.id },
      select: SAFE_USER_SELECT,
    });
    if (!user) throw new UnauthorizedException('User no longer exists');
    return this.withPermissions(user);
  }

  async changePassword(authUser: AuthUser, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: authUser.id } });
    if (!user) throw new UnauthorizedException();
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Current password is incorrect');
    const passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS);
    await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    // Revoke all refresh sessions after a password change.
    await this.prisma.refreshToken.updateMany({ where: { userId: user.id }, data: { revokedAt: new Date() } });
    return { success: true };
  }

  // ---------------------------------------------------------------------------
  // TOTP MFA management
  // ---------------------------------------------------------------------------

  async setupMfa(authUser: AuthUser) {
    const user = await this.prisma.user.findUnique({ where: { id: authUser.id } });
    if (!user) throw new UnauthorizedException();
    if (user.mfaEnabled) throw new BadRequestException('Two-factor authentication is already enabled');
    const secret = generateMfaSecret();
    await this.prisma.user.update({ where: { id: user.id }, data: { mfaSecret: encryptSecret(secret) } });
    return { secret, otpauthUrl: buildOtpauthUrl(user.email, secret) };
  }

  async enableMfa(authUser: AuthUser, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: authUser.id } });
    const secret = decryptSecret(user?.mfaSecret);
    if (!user || !secret) throw new BadRequestException('Start authenticator setup first');
    if (!verifyTotp(secret, code)) throw new BadRequestException('Invalid authentication code');
    // Issue single-use recovery codes once; only their hashes are stored.
    const recoveryCodes = generateRecoveryCodes(10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        mfaEnabled: true,
        mfaRecoveryCodes: JSON.stringify(recoveryCodes.map(hashRecoveryCode)),
      },
    });
    return { enabled: true, recoveryCodes };
  }

  async disableMfa(authUser: AuthUser, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: authUser.id } });
    if (!user) throw new UnauthorizedException();
    if (user.mfaEnabled && !this.verifyMfaChallenge(user, code, true)) {
      throw new BadRequestException('Invalid authentication code');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: false, mfaSecret: null, mfaRecoveryCodes: null },
    });
    return { enabled: false };
  }

  /**
   * Validate an MFA challenge: a 6-digit TOTP code against the decrypted
   * secret, or a single-use recovery code (consumed when `consume` is set).
   */
  private verifyMfaChallenge(
    user: { id: string; mfaSecret: string | null; mfaRecoveryCodes: string | null },
    token: string,
    consume: boolean,
  ): boolean {
    const secret = decryptSecret(user.mfaSecret);
    if (secret && verifyTotp(secret, token)) return true;
    if (isRecoveryCodeFormat(token)) {
      const hashes = parseRecoveryHashes(user.mfaRecoveryCodes);
      if (recoveryCodeMatches(token, hashes)) {
        if (consume) {
          const remaining = hashes.filter((h) => h !== hashRecoveryCode(token));
          void this.prisma.user
            .update({ where: { id: user.id }, data: { mfaRecoveryCodes: JSON.stringify(remaining) } })
            .catch(() => undefined);
        }
        return true;
      }
    }
    return false;
  }

  private withPermissions<T extends { role: string } | null>(user: T) {
    if (!user) return user;
    return { ...user, permissions: permissionsForRole(user.role) };
  }
}
