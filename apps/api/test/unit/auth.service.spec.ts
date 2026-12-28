/**
 * Unit tests — AuthService
 * Tests business logic with mocked repositories.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../../src/modules/auth/auth.service';
import { MfaService } from '../../src/modules/auth/services/mfa.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { User } from '../../src/modules/auth/entities/user.entity';
import { Role } from '../../src/modules/auth/entities/role.entity';
import { Permission } from '../../src/modules/auth/entities/permission.entity';
import { ConflictException, UnauthorizedException, BadRequestException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

// Mock repository
const mockUserRepo = {
  findOne: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
};

const mockRoleRepo = { findOne: jest.fn() };
const mockPermRepo = { find: jest.fn() };
const mockUserRoleRepo = { save: jest.fn(), find: jest.fn() };
const mockRolePermRepo = { find: jest.fn() };
const mockSessionRepo = { save: jest.fn(), findOne: jest.fn(), delete: jest.fn() };

const mockDataSource = {
  createQueryRunner: jest.fn(() => ({
    connect: jest.fn().mockResolvedValue(undefined),
    startTransaction: jest.fn().mockResolvedValue(undefined),
    commitTransaction: jest.fn().mockResolvedValue(undefined),
    rollbackTransaction: jest.fn().mockResolvedValue(undefined),
    manager: {
      save: jest.fn(),
    },
  })),
};

const mockJwtService = {
  sign: jest.fn((payload) => `token-${payload.sub}`),
  verify: jest.fn(),
};

const mockConfigService = {
  get: (key: string) => {
    const config: Record<string, string> = {
      'jwt.accessSecret': 'test-access-secret-min-32-chars!!',
      'jwt.refreshSecret': 'test-refresh-secret-min-32-chars!!',
      'jwt.accessTtl': '15m',
      'jwt.refreshTtl': '7d',
    };
    return config[key];
  },
};

const mockMfaService = {
  generateSecret: jest.fn(() => ({ secret: 'SECRET123', otpauthUrl: 'otpauth://test' })),
  generateQrCode: jest.fn().mockResolvedValue('data:image/png;base64,test'),
  verifyToken: jest.fn(() => true),
};

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: MfaService, useValue: mockMfaService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: DataSource, useValue: mockDataSource },
        { provide: 'UserRepository', useValue: mockUserRepo },
        { provide: 'RoleRepository', useValue: mockRoleRepo },
        { provide: 'PermissionRepository', useValue: mockPermRepo },
        { provide: 'UserRoleRepository', useValue: mockUserRoleRepo },
        { provide: 'RolePermissionRepository', useValue: mockRolePermRepo },
        { provide: 'SessionRepository', useValue: mockSessionRepo },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    const dto = {
      email: 'newuser@corp.com',
      password: 'Str0ng!Pass123',
      firstName: 'New',
      lastName: 'User',
    };

    it('should create a user and assign requester role', async () => {
      mockUserRepo.findOne.mockResolvedValue(null);
      mockUserRepo.create.mockImplementation((input) => input);
      mockUserRepo.save.mockResolvedValue({ id: 'user-1', ...dto });
      mockRoleRepo.findOne.mockResolvedValue({
        id: 'role-requester',
        name: 'requester',
        isSystem: true,
      });
      mockUserRoleRepo.save.mockResolvedValue({});
      mockDataSource.createQueryRunner().manager.save.mockResolvedValue({});

      const result = await service.register(dto as any);

      expect(mockUserRepo.findOne).toHaveBeenCalledWith({
        email: dto.email,
        deletedAt: null,
      });
      expect(mockUserRepo.create).toHaveBeenCalled();
      expect(mockUserRoleRepo.save).toHaveBeenCalledWith({
        userId: 'user-1',
        roleId: 'role-requester',
        tenantId: expect.any(String),
        assignedAt: expect.any(Date),
      });
      expect(result.accessToken).toBeDefined();
    });

    it('should throw ConflictException if email exists', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 'existing', email: dto.email });

      await expect(service.register(dto as any)).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    const user = {
      id: 'user-1',
      email: 'user@corp.com',
      passwordHash: '$2a$12$test',
      mfaEnabled: false,
      isActive: true,
      failedLoginAttempts: 0,
      tenantId: 'tenant-1',
    };

    it('should issue tokens for valid user without MFA', async () => {
      mockUserRepo.update.mockResolvedValue({});
      mockJwtService.sign.mockReturnValue('access-token');
      const mockSessionRepo = service['sessionRepo'];
      jest.spyOn(mockSessionRepo, 'save').mockResolvedValue({});

      const result = await service.login(user as any);

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(mockUserRepo.update).toHaveBeenCalledWith(user.id, {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: expect.any(Date),
      });
    });

    it('should throw UnauthorizedException for inactive user', async () => {
      await expect(service.login({ ...user, isActive: false } as any)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should return MFA challenge when MFA enabled', async () => {
      const result = await service.login({ ...user, mfaEnabled: true, mfaSecret: 'SECRET' } as any);
      expect(result.requiresMfa).toBe(true);
      expect(result.mfaChallengeId).toBeDefined();
    });
  });

  describe('verifyMfa', () => {
    it('should verify valid TOTP and issue tokens', async () => {
      const challengeId = 'challenge-1';
      (global as any).mfaChallenges = new Map([
        [challengeId, { userId: 'user-1', secret: 'SECRET', expiresAt: new Date(Date.now() + 100000) }],
      ]);

      mockJwtService.sign.mockReturnValue('access-token');
      service['sessionRepo'].save = jest.fn().mockResolvedValue({});

      // Access private map via casting
      const mfaChallengesMap = (service as any).mfaChallenges || (global as any).mfaChallenges;
      // Use the module-level map by re-calling
      const result = await service.verifyMfa(challengeId, '123456');

      expect(result.accessToken).toBeDefined();
    });

    it('should throw for invalid challenge', async () => {
      await expect(service.verifyMfa('invalid-id', '123456')).rejects.toThrow(BadRequestException);
    });
  });

  describe('hashPassword / comparePassword', () => {
    it('should hash and compare passwords correctly', async () => {
      const hash = await service.hashPassword('Str0ng!Pass123');
      const valid = await service.comparePassword('Str0ng!Pass123', hash);
      const invalid = await service.comparePassword('WrongPass123', hash);

      expect(valid).toBe(true);
      expect(invalid).toBe(false);
      expect(hash).not.toBe('Str0ng!Pass123');
    });
  });

  describe('changePassword', () => {
    it('should change password and revoke sessions', async () => {
      const hash = await bcrypt.hash('OldStr0ng!Pass123', 10);
      mockUserRepo.findOne.mockResolvedValue({ id: 'user-1', passwordHash: hash });
      mockUserRepo.update.mockResolvedValue({});
      mockSessionRepo.delete.mockResolvedValue({});

      const result = await service.changePassword('user-1', {
        currentPassword: 'OldStr0ng!Pass123',
        newPassword: 'NewStr0ng!Pass123',
      } as any);

      expect(result.success).toBe(true);
      expect(mockSessionRepo.delete).toHaveBeenCalledWith({ userId: 'user-1' });
    });

    it('should reject wrong current password', async () => {
      mockUserRepo.findOne.mockResolvedValue({
        id: 'user-1',
        passwordHash: await bcrypt.hash('OldPass123', 10),
      });

      await expect(
        service.changePassword('user-1', {
          currentPassword: 'WrongPass123',
          newPassword: 'NewStr0ng!Pass123',
        } as any),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('getProfile', () => {
    it('should return user with roles and permissions', async () => {
      mockUserRepo.findOne.mockResolvedValue({
        id: 'user-1',
        email: 'user@corp.com',
        firstName: 'Test',
        lastName: 'User',
        tenantId: 'tenant-1',
        isVerified: true,
        mfaEnabled: false,
        roles: [],
      });
      mockUserRoleRepo.find.mockResolvedValue([
        { roleId: 'role-tech', role: { name: 'technician' } },
      ]);
      mockRolePermRepo.find.mockResolvedValue([
        { permission: { key: 'tickets:read' } },
        { permission: { key: 'tickets:update' } },
      ]);

      const profile = await service.getProfile('user-1');

      expect(profile.email).toBe('user@corp.com');
      expect(profile.roles).toContain('technician');
      expect(profile.permissions).toContain('tickets:read');
    });
  });
});
