/**
 * Auth Service Unit Tests
 * Covers registration, login, password hashing, MFA, token refresh.
 */
import { AuthService } from '../../modules/auth/auth.service';
import { ConflictException, UnauthorizedException } from '@nestjs/common';

jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('$2a$12$hashedpasswordhashpasswordhashpass'),
  compare: jest.fn().mockImplementation((plain: string) => Promise.resolve(plain === 'testpass123')),
  genSalt: jest.fn().mockResolvedValue('salt'),
}));

jest.setTimeout(30000);

function mockRepo(overrides: Record<string, any> = {}) {
  return {
    findOne: jest.fn(overrides.findOne),
    create: jest.fn(overrides.create ?? ((d: any) => d)),
    save: jest.fn(overrides.save ?? jest.fn().mockImplementation((d: any) => Promise.resolve({ ...d, id: 'saved-id' }))),
    update: jest.fn(overrides.update),
    delete: jest.fn(overrides.delete),
  } as any;
}

const mockMfaService = {
  verifyToken: jest.fn(),
  generateSecret: jest.fn(),
  generateQrCode: jest.fn(),
};

const mockEmailService = {
  sendVerificationEmail: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
};

const mockJwtService = {
  sign: jest.fn(),
  verify: jest.fn(),
};

const mockConfig = {
  get: jest.fn((key: string) => {
    const defaults: Record<string, string> = {
      'jwt.accessSecret': 'test-access-secret-min-32-chars!!',
      'jwt.refreshSecret': 'test-refresh-secret-min-32-chars!!',
      'jwt.accessTtl': '15m',
      'jwt.refreshTtl': '7d',
    };
    return defaults[key];
  }),
};

const mockDataSource = {
  createQueryRunner: jest.fn(() => ({
    connect: jest.fn().mockResolvedValue(undefined),
    startTransaction: jest.fn().mockResolvedValue(undefined),
    commitTransaction: jest.fn().mockResolvedValue(undefined),
    rollbackTransaction: jest.fn().mockResolvedValue(undefined),
    manager: {
      save: jest.fn(),
      update: jest.fn(),
    },
  })),
} as any;

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: any;
  let roleRepo: any;
  let permRepo: any;
  let userRoleRepo: any;
  let rolePermRepo: any;
  let sessionRepo: any;

  beforeEach(() => {
    jest.clearAllMocks();

    userRepo = mockRepo();
    roleRepo = mockRepo();
    permRepo = mockRepo();
    userRoleRepo = mockRepo();
    rolePermRepo = mockRepo();
    sessionRepo = mockRepo();

    service = new AuthService(
      userRepo as any,
      roleRepo as any,
      permRepo as any,
      userRoleRepo as any,
      rolePermRepo as any,
      sessionRepo as any,
      mockJwtService as any,
      mockConfig as any,
      mockDataSource as any,
      mockMfaService as any,
      mockEmailService as any,
    );
  });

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

  describe('register', () => {
    const registerDto = {
      email: 'newuser@acme.com',
      password: 'Str0ng!Pass123',
      firstName: 'New',
      lastName: 'User',
    };

    it('should create a user and assign requester role', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(null);
      roleRepo.findOne = jest.fn().mockResolvedValue({
        id: 'requester-role-id',
        name: 'requester',
        isSystem: true,
      });
      const mockQr = {
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn().mockResolvedValue({ id: 'user-id', email: 'newuser@acme.com' }),
          update: jest.fn(),
        },
      };
      mockDataSource.createQueryRunner = jest.fn().mockReturnValue(mockQr);

      const result = await service.register(registerDto as any);

      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: { email: registerDto.email },
      });
      expect(mockQr.manager.save).toHaveBeenCalled();
      expect(result.user.email).toBe(registerDto.email);
      expect(result.requiresMfa).toBe(false);
    });

    it('should throw ConflictException if email exists', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue({ id: 'existing' });

      await expect(service.register(registerDto as any)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('login', () => {
    const user = {
      id: 'user-id',
      email: 'user@acme.com',
      passwordHash: '$2a$12$hashedpassword',
      isActive: true,
      mfaEnabled: false,
      tenantId: 'tenant-id',
      failedLoginAttempts: 0,
      lockedUntil: null,
      fullName: 'Test User',
      roles: [{ name: 'requester' }],
    } as any;

    it('should issue tokens for valid credentials', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(user);
      mockJwtService.sign = jest.fn().mockReturnValue('fake-token');
      sessionRepo.save = jest.fn().mockResolvedValue({});
      userRoleRepo.find = jest.fn().mockResolvedValue([
        { role: { name: 'requester', key: 'tickets:read' } },
      ]);
      rolePermRepo.find = jest.fn().mockResolvedValue([
        { permission: { key: 'tickets:read' } },
      ]);

      const result = await service.login(user);

      expect(result.accessToken).toBe('fake-token');
      expect(result.refreshToken).toBe('fake-token');
      expect(result.requiresMfa).toBe(false);
    });

    it('should throw UnauthorizedException if account is locked', async () => {
      const lockedUser = { ...user, lockedUntil: new Date(Date.now() + 1000000) };
      await expect(service.login(lockedUser)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should require MFA if mfaEnabled', async () => {
      const mfaUser = { ...user, mfaEnabled: true, mfaSecret: 'JBSWY3DPEHPK3PXP' };
      (service as any).createMfaChallenge = jest.fn().mockReturnValue('challenge-id');
      const result = await service.login(mfaUser);
      expect(result.requiresMfa).toBe(true);
      expect(result.mfaChallengeId).toBe('challenge-id');
    });
  });

  describe('validateUser', () => {
    it('should return null for non-existent user', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(null);
      const result = await service.validateUser('none@test.com', 'pass');
      expect(result).toBeNull();
    });

    it('should increment failed attempts and lock after 5 failures', async () => {
      const user = {
        id: 'u1',
        email: 'u@t.com',
        passwordHash: await (service as any).hashPassword('goodpass'),
        failedLoginAttempts: 4,
        lockedUntil: null,
      } as any;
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