/**
 * Unit tests — ChangeService
 * Tests change request lifecycle, approval workflow, calendar, dashboard.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ChangeService } from '../../src/modules/changes/services/change.service';
import { Repository, DataSource } from 'typeorm';
import { ChangeRequest } from '../../src/modules/changes/entities/change-request.entity';
import { ChangeApproval } from '../../src/modules/changes/entities/change-approval.entity';
import { Ticket } from '../../src/modules/incidents/entities/ticket.entity';
import { User } from '../../src/modules/auth/entities/user.entity';
import { ChangeStatus } from '../../src/modules/changes/enums/change-status.enum';
import { ChangeType } from '../../src/modules/changes/enums/change-type.enum';
import { ChangeRisk } from '../../src/modules/changes/enums/change-risk.enum';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';

describe('ChangeService', () => {
  let service: ChangeService;
  let changeRepo: any;
  let approvalRepo: Repository<ChangeApproval>;
  let ticketRepo: Repository<Ticket>;
  let userRepo: Repository<User>;

  const mockUser: User = {
    id: 'user-1',
    tenantId: 'tenant-1',
    email: 'manager@corp.com',
    firstName: 'Maya',
    lastName: 'Chen',
    fullName: 'Maya Chen',
    roles: ['manager'],
    permissions: ['changes:create', 'changes:read', 'changes:update', 'changes:approve'],
    isActive: true,
    mfaEnabled: false,
    passwordHash: 'hash',
    phone: undefined,
    isVerified: true,
    mfaSecret: undefined,
    ssoProvider: undefined,
    ssoSubjectId: undefined,
    lastLoginAt: undefined,
    failedLoginAttempts: 0,
    lockedUntil: undefined,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: undefined,
  };

  const mockTech: User = {
    ...mockUser,
    id: 'user-tech',
    email: 'tech@corp.com',
    roles: ['technician'],
  };

  beforeEach(async () => {
    changeRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      generateChangeNumber: jest.fn().mockResolvedValue('CHG-0001'),
      getCalendar: jest.fn().mockResolvedValue([]),
      countByStatus: jest.fn().mockResolvedValue({ draft: 1, submitted: 2 }),
    };

    approvalRepo = {
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
    };

    ticketRepo = { findOne: jest.fn() };
    userRepo = { findOne: jest.fn() };

    const mockDataSource = {
      createQueryRunner: jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: { save: jest.fn() },
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChangeService,
        { provide: 'ChangeRequestRepository', useValue: changeRepo },
        { provide: 'ChangeApprovalRepository', useValue: approvalRepo },
        { provide: 'TicketRepository', useValue: ticketRepo },
        { provide: 'UserRepository', useValue: userRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<ChangeService>(ChangeService);
  });

  describe('create', () => {
    it('should create a change request with auto-generated number', async () => {
      const dto = {
        title: 'Apply security patches',
        description: 'Apply cumulative updates',
        type: ChangeType.NORMAL,
        risk: ChangeRisk.MEDIUM,
        impact: 'medium',
        rollbackPlan: 'Rollback and restore from snapshot',
        plannedStart: new Date('2026-12-28T02:00:00Z').toISOString(),
        plannedEnd: new Date('2026-12-28T04:00:00Z').toISOString(),
      };

      changeRepo.create.mockImplementation((input) => input);
      changeRepo.save.mockResolvedValue({
        id: 'change-1',
        changeNumber: 'CHG-0001',
        ...dto,
        status: ChangeStatus.DRAFT,
        tenantId: 'tenant-1',
        requestedById: mockUser.id,
        cabApproved: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const mockManager = { save: jest.fn().mockResolvedValue({}) };
      (service as any).dataSource.createQueryRunner.mockReturnValue({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        manager: mockManager,
      });

      const result = await service.create(dto, mockUser);

      expect(result.changeNumber).toBe('CHG-0001');
      expect(result.status).toBe(ChangeStatus.DRAFT);
      expect(changeRepo.generateChangeNumber).toHaveBeenCalledWith('tenant-1');
    });

    it('should reject when planned end is before start', async () => {
      const dto = {
        title: 'Test',
        description: 'Test',
        type: ChangeType.NORMAL,
        risk: ChangeRisk.LOW,
        impact: 'low',
        rollbackPlan: 'Rollback',
        plannedStart: new Date('2026-12-28T04:00:00Z').toISOString(),
        plannedEnd: new Date('2026-12-28T02:00:00Z').toISOString(),
      };

      await expect(service.create(dto, mockUser)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findOne', () => {
    it('should return change request with relations', async () => {
      const change = {
        id: 'change-1',
        changeNumber: 'CHG-0001',
        title: 'Test Change',
        status: ChangeStatus.SUBMITTED,
        requestedBy: { id: 'user-1', fullName: 'Maya Chen' },
        changeManager: null,
        approvals: [],
        cabApproved: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      changeRepo.findOne.mockResolvedValue(change as any);

      const result = await service.findOne('change-1', mockUser);

      expect(result.id).toBe('change-1');
      expect(result.changeNumber).toBe('CHG-0001');
    });

    it('should throw NotFoundException for missing change', async () => {
      changeRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne('missing', mockUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should allow requester to update their own change', async () => {
      const change = {
        id: 'change-1',
        status: ChangeStatus.DRAFT,
        requestedById: mockUser.id,
        changeManagerId: null,
      };
      changeRepo.findOne.mockResolvedValue(change as any);

      const mockQueryRunner = {
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        manager: { save: jest.fn().mockResolvedValue({}) },
      };
      (service as any).dataSource.createQueryRunner.mockReturnValue(mockQueryRunner);

      changeRepo.findOne.mockResolvedValueOnce(change as any).mockResolvedValue({
        ...change,
        title: 'Updated',
      } as any);

      const result = await service.update(
        'change-1',
        { title: 'Updated' },
        mockUser,
      );

      expect(mockQueryRunner.manager.save).toHaveBeenCalled();
    });

    it('should forbid non-requester/non-manager from updating', async () => {
      const change = {
        id: 'change-1',
        status: ChangeStatus.DRAFT,
        requestedById: 'other-user',
        changeManagerId: null,
      };
      changeRepo.findOne.mockResolvedValue(change as any);

      await expect(
        service.update('change-1', { title: 'Updated' }, mockTech),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject status change for implemented change', async () => {
      const change = {
        id: 'change-1',
        status: ChangeStatus.IMPLEMENTED,
        requestedById: mockUser.id,
      };
      changeRepo.findOne.mockResolvedValue(change as any);

      await expect(
        service.update('change-1', { status: ChangeStatus.CLOSED }, mockUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('approve', () => {
    it('should approve a submitted change', async () => {
      const change = {
        id: 'change-1',
        changeNumber: 'CHG-0001',
        status: ChangeStatus.SUBMITTED,
        changeManagerId: mockUser.id,
        approvals: [],
      };
      changeRepo.findOne.mockResolvedValue(change as any);
      approvalRepo.find.mockResolvedValue([]);

      const mockQueryRunner = {
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        manager: { save: jest.fn().mockResolvedValue({}) },
      };
      (service as any).dataSource.createQueryRunner.mockReturnValue(mockQueryRunner);

      const result = await service.approve(
        'change-1',
        { decision: 'approved', comments: 'Looks good' },
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(result.decision).toBe('approved');
      expect(change.cabApproved).toBe(true);
    });

    it('should reject if change is not submitted', async () => {
      const change = {
        id: 'change-1',
        status: ChangeStatus.DRAFT,
        approvals: [],
      };
      changeRepo.findOne.mockResolvedValue(change as any);

      await expect(
        service.approve('change-1', { decision: 'approved' }, mockUser),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject duplicate approval from same user', async () => {
      const change = {
        id: 'change-1',
        status: ChangeStatus.SUBMITTED,
        changeManagerId: mockUser.id,
        approvals: [{ approverId: mockUser.id, decision: 'approved' }],
      };
      changeRepo.findOne.mockResolvedValue(change as any);

      await expect(
        service.approve('change-1', { decision: 'approved' }, mockUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('implement', () => {
    it('should implement an approved change', async () => {
      const change = {
        id: 'change-1',
        status: ChangeStatus.APPROVED,
        changeManagerId: mockUser.id,
      };
      changeRepo.findOne.mockResolvedValue(change as any);
      changeRepo.save.mockResolvedValue({});

      const result = await service.implement('change-1', mockUser);

      expect(result.success).toBe(true);
      expect(change.status).toBe(ChangeStatus.IMPLEMENTED);
    });

    it('should forbid non-change-manager from implementing', async () => {
      const change = {
        id: 'change-1',
        status: ChangeStatus.APPROVED,
        changeManagerId: 'other-user',
      };
      changeRepo.findOne.mockResolvedValue(change as any);

      await expect(
        service.implement('change-1', mockTech),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getDashboardStats', () => {
    it('should return change counts by status', async () => {
      changeRepo.countByStatus.mockResolvedValue({
        draft: 3,
        submitted: 2,
        approved: 1,
        implemented: 5,
        closed: 10,
      });

      const result = await service.getDashboardStats('tenant-1');

      expect(result.draft).toBe(3);
      expect(result.submitted).toBe(2);
      expect(result.approved).toBe(1);
      expect(result.implemented).toBe(5);
      expect(result.closed).toBe(10);
    });
  });
});
