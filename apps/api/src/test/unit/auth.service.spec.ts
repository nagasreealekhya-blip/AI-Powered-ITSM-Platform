/**
 * Auth Service Unit Tests
 * Covers registration, login, MFA, token refresh, logout, and password change.
 */
import { AuthService } from '../../modules/auth/auth.service';
import { mfaChallenges } from '../../modules/auth/auth.service';
import {
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('$2a$12$hashedpasswordhashpasswordhashpass'),
  compare: jest
    .fn()
    .mockImplementation((plain: string) => Promise.resolve(plain === 'testpass123')),
  genSalt: jest.fn().mockResolvedValue('salt'),
}));

function mockRepo(overrides: Record<string, any> = {}) {
  return {
    findOne: jest.fn(overrides.findOne ?? jest.fn().mockResolvedValue(null)),
    find: jest.fn(overrides.find ?? jest.fn().mockResolvedValue([])),
    create: jest.fn(overrides.create ?? ((d: any) => d)),
    save: jest.fn(overrides.save ?? jest.fn().mockResolvedValue(undefined)),
    update: jest.fn(overrides.update),
    delete: jest.fn(overrides.delete),
    ...overrides,
  } as any;
}

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: any;
  let roleRepo: any;
  let permRepo: any;
  let userRoleRepo: any;
  let rolePermRepo: any;
  let sessionRepo: any;
  let jwtService: any;
  let configService: any;
  let dataSource: any;
  let mfaService: any;
  let emailService: any;

  const mockUser = {
    id: 'user-id',
    email: 'user@acme.com',
    passwordHash: '$2a$12$hashedpasswordhashpasswordhashpass',
    isActive: true,
    mfaEnabled: false,
    failedLoginAttempts: 0,
    lockedUntil: null,
    tenantId: 'tenant-id',
    fullName: 'Test User',
    lastLoginAt: null,
    roles: [{ name: 'requester', key: 'tickets:read' }],
  };

  beforeEach(() => {
    jest.clearAllMocks();

    userRepo = mockRepo();
    roleRepo = mockRepo();
    permRepo = mockRepo();
    userRoleRepo = mockRepo();
    rolePermRepo = mockRepo();
    sessionRepo = mockRepo();

    jwtService = {
      sign: jest.fn().mockReturnValue('fake-jwt-token'),
      verify: jest.fn().mockReturnValue({ sub: 'user-id' }),
    };

    configService = {
      get: jest.fn((key: string) => {
        const defaults: Record<string, any> = {
          'jwt.accessSecret': 'test-access-secret-min-32-chars!!',
          'jwt.refreshSecret': 'test-refresh-secret-min-32-chars!!',
          'jwt.accessTtl': '15m',
          'jwt.refreshTtl': '7d',
        };
        return defaults[key];
      }),
    };

    dataSource = {
      createQueryRunner: jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn().mockResolvedValue(undefined),
          update: jest.fn(),
        },
      })),
    } as any;

    mfaService = {
      verifyToken: jest.fn().mockReturnValue(true),
      generateSecret: jest.fn().mockReturnValue({
        secret: 'JBSWY3DPEHPK3PXP',
        otpauthUrl: 'otpauth://totp/ITSM:user@acme.com?secret=JBSWY3DPEHPK3PXP',
      }),
      generateQrCode: jest.fn().mockResolvedValue('data:image/png;base64,....'),
    };

    emailService = {
      sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
      sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    };

    service = new AuthService(
      userRepo,
      roleRepo,
      permRepo,
      userRoleRepo,
      rolePermRepo,
      sessionRepo,
      jwtService,
      configService,
      dataSource,
      mfaService,
      emailService
    ) as any;
  });

  // ------------------------------------------------------------------
  // Hash / Compare Password
  // ------------------------------------------------------------------
  describe('hashPassword / comparePassword', () => {
    it('should return a hashed string different from input', async () => {
      const hash = await (service as any).hashPassword('testpass123');
      expect(typeof hash).toBe('string');
      expect(hash).not.toBe('testpass123');
      expect(hash.length).toBeGreaterThan(20);
    });

    it('should return true for matching password', async () => {
      const hash = await (service as any).hashPassword('testpass123');
      const result = await (service as any).comparePassword('testpass123', hash);
      expect(result).toBe(true);
    });

    it('should return false for non-matching password', async () => {
      const hash = await (service as any).hashPassword('testpass123');
      const result = await (service as any).comparePassword('wrongpass', hash);
      expect(result).toBe(false);
    });
  });

  // ------------------------------------------------------------------
  // Register
  // ------------------------------------------------------------------
  describe('register', () => {
    const registerDto = {
      email: 'newuser@acme.com',
      password: 'Str0ng!Pass123',
      firstName: 'New',
      lastName: 'User',
    } as any;

    it('should create a user and assign requester role', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(null);
      roleRepo.findOne = jest.fn().mockResolvedValue({
        id: 'requester-role-id',
        name: 'requester',
        isSystem: true,
      });

      const mockQueryRunner = {
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn().mockResolvedValue({
            id: 'user-id',
            email: 'newuser@acme.com',
          }),
        },
      };
      dataSource.createQueryRunner = jest.fn().mockReturnValue(mockQueryRunner);

      const result = await service.register(registerDto);

      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: { email: registerDto.email },
      });
      expect(result.user.email).toBe(registerDto.email);
    });

    it('should throw ConflictException if email exists', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue({ id: 'existing' });

      await expect(service.register(registerDto)).rejects.toThrow(ConflictException);
    });
  });

  // ------------------------------------------------------------------
  // Login
  // ------------------------------------------------------------------
  describe('login', () => {
    const validUser = {
      ...mockUser,
      passwordHash: '$2a$12$hashedpasswordhashpasswordhashpass',
      isActive: true,
      mfaEnabled: false,
      lockedUntil: null,
    };

    it('should issue tokens for valid credentials', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(validUser);
      jwtService.sign = jest.fn().mockReturnValue('fake-jwt-token');
      sessionRepo.save = jest.fn().mockResolvedValue({});

      const result = await service.login(validUser as any);

      expect(result.accessToken).toBe('fake-jwt-token');
      expect(result.refreshToken).toBe('fake-jwt-token');
      expect(result.requiresMfa).toBe(false);
    });

    it('should throw UnauthorizedException if account is locked', async () => {
      const lockedUser = {
        ...validUser,
        lockedUntil: new Date(Date.now() + 1000000),
      };
      userRepo.findOne = jest.fn().mockResolvedValue(lockedUser);

      await expect(service.login(lockedUser as any)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if account is deactivated', async () => {
      const deactivatedUser = {
        ...validUser,
        isActive: false,
      };
      userRepo.findOne = jest.fn().mockResolvedValue(deactivatedUser);

      await expect(service.login(deactivatedUser as any)).rejects.toThrow(UnauthorizedException);
    });

    it('should require MFA if mfaEnabled', async () => {
      const mfaUser = {
        ...validUser,
        mfaEnabled: true,
        mfaSecret: 'JBSWY3DPEHPK3PXP',
      };
      userRepo.findOne = jest.fn().mockResolvedValue(mfaUser);

      const result = await service.login(mfaUser as any);

      expect(result.requiresMfa).toBe(true);
      expect(result.mfaChallengeId).toBeDefined();
    });
  });

  // ------------------------------------------------------------------
  // Verify MFA
  // ------------------------------------------------------------------
  describe('verifyMfa', () => {
    const challengeId = 'challenge-id-123';
    const mfaUser = {
      id: 'user-id',
      email: 'user@acme.com',
      tenantId: 'tenant-id',
      mfaSecret: 'JBSWY3DPEHPK3PXP',
      mfaEnabled: true,
      fullName: 'Test User',
    };

    it('should verify valid TOTP code and issue tokens', async () => {
      mfaChallenges.set(challengeId, {
        userId: 'user-id',
        secret: 'JBSWY3DPEHPK3PXP',
        expiresAt: new Date(Date.now() + 300000),
      });
      userRepo.findOne = jest.fn().mockResolvedValue(mfaUser);
      jwtService.sign = jest.fn().mockReturnValue('fake-jwt-token');
      sessionRepo.save = jest.fn().mockResolvedValue({});

      const result = await service.verifyMfa(challengeId, '123456');

      expect(mfaChallenges.has(challengeId)).toBe(false);
      expect(result.accessToken).toBe('fake-jwt-token');
    });

    it('should throw BadRequestException for invalid challenge ID', async () => {
      await expect(service.verifyMfa('invalid-id', '123456')).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for expired challenge', async () => {
      mfaChallenges.set(challengeId, {
        userId: 'user-id',
        secret: 'JBSWY3DPEHPK3PXP',
        expiresAt: new Date(Date.now() - 300000), // expired 5 minutes ago
      });

      await expect(service.verifyMfa(challengeId, '123456')).rejects.toThrow(BadRequestException);
    });

    it('should throw UnauthorizedException if MFA not configured', async () => {
      const userWithoutSecret = { ...mfaUser, mfaSecret: undefined };
      mfaChallenges.set(challengeId, {
        userId: 'user-id',
        secret: 'JBSWY3DPEHPK3PXP',
        expiresAt: new Date(Date.now() + 300000),
      });
      userRepo.findOne = jest.fn().mockResolvedValue(userWithoutSecret);

      await expect(service.verifyMfa(challengeId, '123456')).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for invalid TOTP code', async () => {
      mfaService.verifyToken = jest.fn().mockReturnValue(false);
      mfaChallenges.set(challengeId, {
        userId: 'user-id',
        secret: 'JBSWY3DPEHPK3PXP',
        expiresAt: new Date(Date.now() + 300000),
      });
      userRepo.findOne = jest.fn().mockResolvedValue(mfaUser);

      await expect(service.verifyMfa(challengeId, '000000')).rejects.toThrow(UnauthorizedException);
    });
  });

  // ------------------------------------------------------------------
  // MFA Setup / Enable / Disable
  // ------------------------------------------------------------------
  describe('MFA setup', () => {
    it('should generate MFA setup', async () => {
      const user = { ...mockUser, email: 'user@acme.com' };
      userRepo.findOne = jest.fn().mockResolvedValue(user);

      const result = await service.generateMfaSetup('user-id');

      expect(mfaService.generateSecret).toHaveBeenCalledWith('user@acme.com');
      expect(mfaService.generateQrCode).toHaveBeenCalled();
      expect(result.secret).toBeDefined();
      expect(result.otpauthUrl).toBeDefined();
    });

    it('should throw NotFoundException if user not found for MFA setup', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.generateMfaSetup('missing-id')).rejects.toThrow(NotFoundException);
    });

    it('should enable MFA after valid TOTP verification', async () => {
      const user = { ...mockUser, email: 'user@acme.com', mfaSecret: 'JBSWY3DPEHPK3PXP' };
      userRepo.findOne = jest.fn().mockResolvedValue(user);
      userRepo.update = jest.fn().mockResolvedValue({});

      mfaService.verifyToken = jest.fn().mockReturnValue(true);

      const result = await service.enableMfa('user-id', '123456');

      expect(result.success).toBe(true);
      expect(userRepo.update).toHaveBeenCalledWith('user-id', { mfaEnabled: true });
    });

    it('should throw NotFoundException if user not found for enableMFA', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.enableMfa('missing-id', '123456')).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if no MFA secret generated', async () => {
      const user = { ...mockUser, email: 'user@acme.com', mfaSecret: undefined };
      userRepo.findOne = jest.fn().mockResolvedValue(user);

      await expect(service.enableMfa('user-id', '123456')).rejects.toThrow(BadRequestException);
    });

    it('should disable MFA', async () => {
      const user = { ...mockUser, mfaEnabled: true, mfaSecret: 'JBSWY3DPEHPK3PXP' };
      userRepo.findOne = jest.fn().mockResolvedValue(user);
      userRepo.update = jest.fn().mockResolvedValue({});

      const result = await service.disableMfa('user-id');

      expect(result.success).toBe(true);
      expect(userRepo.update).toHaveBeenCalledWith('user-id', {
        mfaEnabled: false,
        mfaSecret: undefined,
      });
    });
  });

  // ------------------------------------------------------------------
  // Refresh Token
  // ------------------------------------------------------------------
  describe('refresh', () => {
    it('should rotate refresh token and issue new tokens', async () => {
      const session = {
        id: 'session-id',
        userId: 'user-id',
        isValid: true,
        refreshTokenHash: 'hashed-refresh-token',
      };
      const user = { ...mockUser, isActive: true };

      jwtService.verify = jest.fn().mockReturnValue({ sub: 'user-id', type: 'refresh' });
      sessionRepo.find = jest.fn().mockResolvedValue([session]);
      userRepo.findOne = jest.fn().mockResolvedValue(user);
      sessionRepo.delete = jest.fn().mockResolvedValue({});
      sessionRepo.save = jest.fn().mockResolvedValue({});
      (service as any).comparePassword = jest.fn().mockResolvedValue(true);

      const result = await service.refresh('old-refresh-token');

      expect(result.accessToken).toBe('fake-jwt-token');
      expect(jwtService.verify).toHaveBeenCalledWith('old-refresh-token', {
        secret: 'test-refresh-secret-min-32-chars!!',
      });
      expect((service as any).comparePassword).toHaveBeenCalledWith(
        'old-refresh-token',
        'hashed-refresh-token'
      );
      expect(sessionRepo.delete).toHaveBeenCalledWith({ id: 'session-id' });
    });

    it('should throw UnauthorizedException for invalid refresh token', async () => {
      jwtService.verify = jest.fn().mockImplementation(() => {
        throw new Error('Invalid token');
      });

      await expect(service.refresh('invalid-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should reject access tokens presented as refresh tokens', async () => {
      jwtService.verify = jest.fn().mockReturnValue({ sub: 'user-id', type: 'access' });

      await expect(service.refresh('access-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if session not found or revoked', async () => {
      jwtService.verify = jest.fn().mockReturnValue({ sub: 'user-id', type: 'refresh' });
      sessionRepo.find = jest.fn().mockResolvedValue([]);

      await expect(service.refresh('stale-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should reject a refresh token that does not match the stored session hash', async () => {
      jwtService.verify = jest.fn().mockReturnValue({ sub: 'user-id', type: 'refresh' });
      sessionRepo.find = jest
        .fn()
        .mockResolvedValue([
          { id: 's1', userId: 'user-id', isValid: true, refreshTokenHash: 'other-hash' },
        ]);
      (service as any).comparePassword = jest.fn().mockResolvedValue(false);

      await expect(service.refresh('stale-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if user is deactivated', async () => {
      const deactivatedUser = { ...mockUser, isActive: false };
      jwtService.verify = jest.fn().mockReturnValue({ sub: 'user-id', type: 'refresh' });
      sessionRepo.find = jest
        .fn()
        .mockResolvedValue([
          { id: 's1', userId: 'user-id', isValid: true, refreshTokenHash: 'hash' },
        ]);
      userRepo.findOne = jest.fn().mockResolvedValue(deactivatedUser);
      (service as any).comparePassword = jest.fn().mockResolvedValue(true);

      await expect(service.refresh('stale-token')).rejects.toThrow(UnauthorizedException);
    });
  });

  // ------------------------------------------------------------------
  // Logout
  // ------------------------------------------------------------------
  describe('logout', () => {
    it('should logout user and revoke sessions', async () => {
      sessionRepo.delete = jest.fn().mockResolvedValue({});

      const result = await service.logout('user-id');

      expect(sessionRepo.delete).toHaveBeenCalledWith({ userId: 'user-id' });
      expect(result.success).toBe(true);
    });
  });

  describe('logoutSession', () => {
    it('revokes only the session matching the refresh token', async () => {
      jwtService.verify = jest.fn().mockReturnValue({ sub: 'user-id', type: 'refresh' });
      sessionRepo.find = jest.fn().mockResolvedValue([
        { id: 's1', userId: 'user-id', refreshTokenHash: 'hash-a' },
        { id: 's2', userId: 'user-id', refreshTokenHash: 'hash-b' },
      ]);
      sessionRepo.delete = jest.fn().mockResolvedValue({});
      (service as any).comparePassword = jest.fn(
        async (plain: string, hash: string) => plain === 'token-b' && hash === 'hash-b'
      );

      const result = await service.logoutSession('token-b');

      expect(result.success).toBe(true);
      expect(sessionRepo.delete).toHaveBeenCalledWith({ id: 's2' });
      expect(sessionRepo.delete).toHaveBeenCalledTimes(1);
    });

    it('succeeds silently for invalid or missing refresh tokens', async () => {
      jwtService.verify = jest.fn().mockImplementation(() => {
        throw new Error('bad token');
      });

      expect((await service.logoutSession('bad-token')).success).toBe(true);
      expect((await service.logoutSession(undefined)).success).toBe(true);
    });
  });

  // ------------------------------------------------------------------
  // Change Password
  // ------------------------------------------------------------------
  describe('changePassword', () => {
    const changePasswordDto = {
      currentPassword: 'oldpass123',
      newPassword: 'NewStr0ng!Pass123',
    } as any;

    it('should change password successfully', async () => {
      const user = {
        ...mockUser,
        passwordHash: '$2a$12$hashedpasswordhashpasswordhashpass',
      };
      userRepo.findOne = jest.fn().mockResolvedValue(user);
      userRepo.update = jest.fn().mockResolvedValue({});
      sessionRepo.delete = jest.fn().mockResolvedValue({});

      (service as any).comparePassword = jest.fn().mockResolvedValue(true);
      (service as any).hashPassword = jest.fn().mockResolvedValue('newhashedpassword');

      const result = await service.changePassword('user-id', changePasswordDto);

      expect(result.success).toBe(true);
      expect(userRepo.update).toHaveBeenCalledWith('user-id', {
        passwordHash: 'newhashedpassword',
      });
      expect(sessionRepo.delete).toHaveBeenCalledWith({ userId: 'user-id' });
    });

    it('should throw NotFoundException if user not found', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.changePassword('missing-id', changePasswordDto)).rejects.toThrow(
        NotFoundException
      );
    });

    it('should throw BadRequestException if no password hash (SSO user)', async () => {
      const ssoUser = { ...mockUser, passwordHash: undefined };
      userRepo.findOne = jest.fn().mockResolvedValue(ssoUser);

      await expect(service.changePassword('user-id', changePasswordDto)).rejects.toThrow(
        BadRequestException
      );
    });

    it('should throw UnauthorizedException if current password is incorrect', async () => {
      const user = {
        ...mockUser,
        passwordHash: '$2a$12$hashedpasswordhashpasswordhashpass',
      };
      userRepo.findOne = jest.fn().mockResolvedValue(user);
      (service as any).comparePassword = jest.fn().mockResolvedValue(false);

      await expect(service.changePassword('user-id', changePasswordDto)).rejects.toThrow(
        UnauthorizedException
      );
    });
  });

  // ------------------------------------------------------------------
  // Validate User
  // ------------------------------------------------------------------
  describe('validateUser', () => {
    it('should return null for non-existent user', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(null);

      const result = await service.validateUser('none@test.com', 'pass');
      expect(result).toBeNull();
    });

    it('should increment failed attempts and lock after 5 failures', async () => {
      const hash = '$2a$12$hashedpasswordhashpasswordhashpass';
      (service as any).hashPassword = jest.fn().mockResolvedValue(hash);
      (service as any).comparePassword = jest.fn().mockResolvedValue(false);

      const user = {
        id: 'u1',
        email: 'u@t.com',
        passwordHash: hash,
        failedLoginAttempts: 4,
        lockedUntil: null,
      };
      userRepo.findOne = jest.fn().mockResolvedValue(user);
      userRepo.update = jest.fn().mockResolvedValue({});

      const result = await service.validateUser('u@t.com', 'wrongpass');

      expect(result).toBeNull();
      expect(userRepo.update).toHaveBeenCalledWith('u1', {
        failedLoginAttempts: 5,
        lockedUntil: expect.any(Date),
      });
    });
  });
});
