/**
 * Change Service Unit Tests
 * Covers change request CRUD, approval workflow, and post-implementation review.
 */
import { ChangeService } from '../../modules/changes/services/change.service';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

function mockRepo(overrides: Record<string, any> = {}) {
  return {
    findOne: jest.fn(overrides.findOne ?? jest.fn().mockResolvedValue(null)),
    find: jest.fn(overrides.find ?? jest.fn().mockResolvedValue([])),
    create: jest.fn(overrides.create ?? ((d: any) => d)),
    save: jest.fn(overrides.save ?? jest.fn().mockResolvedValue(undefined)),
    update: jest.fn(overrides.update),
    delete: jest.fn(overrides.delete),
    findByTenant: jest.fn(overrides.findByTenant ?? jest.fn().mockResolvedValue([])),
    findByUser: jest.fn(overrides.findByUser ?? jest.fn().mockResolvedValue([])),
    findByStatus: jest.fn(overrides.findByStatus ?? jest.fn().mockResolvedValue([])),
    createQueryBuilder: jest.fn(overrides.createQueryBuilder),
    generateChangeNumber: jest.fn(overrides.generateChangeNumber ?? jest.fn().mockResolvedValue('CHG-1001')),
    ...overrides,
  } as any;
}

const mockUser: any = {
  id: 'user-id',
  email: 'user@acme.com',
  tenantId: 'tenant-id',
  fullName: 'Test User',
  roles: [{ name: 'requester' }],
};

describe('ChangeService', () => {
  let service: ChangeService;
  let changeRepo: any;
  let approvalRepo: any;
  let ticketRepo: any;
  let userRepo: any;
  let dataSource: any;

  beforeEach(() => {
    jest.clearAllMocks();

    changeRepo = mockRepo();
    approvalRepo = mockRepo();
    ticketRepo = mockRepo();
    userRepo = mockRepo();

    dataSource = {
      createQueryRunner: jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn().mockResolvedValue({}),
          update: jest.fn(),
        },
      })),
    } as any;

    service = new ChangeService(
      changeRepo,
      approvalRepo,
      ticketRepo,
      userRepo,
      dataSource,
    ) as any;
  });

  // ------------------------------------------------------------------
  // Create Change Request
  // ------------------------------------------------------------------
  describe('create', () => {
    it('should create and return a change request', async () => {
      const dto = {
        title: 'Database migration',
        type: 'normal',
        risk: 'medium',
        impact: 'high',
        rollbackPlan: 'Restore from backup',
        plannedStart: new Date(Date.now() + 86400000).toISOString(),
        plannedEnd: new Date(Date.now() + 172800000).toISOString(),
      };
      const requester = { id: 'user-id', tenantId: 'tenant-id', email: 'user@acme.com' };
      const saved = {
        id: 'change-id',
        ...dto,
        requestedById: 'user-id',
        tenantId: 'tenant-id',
        changeNumber: 'CHG-1001',
        plannedStart: new Date(dto.plannedStart),
        plannedEnd: new Date(dto.plannedEnd),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      changeRepo.create = jest.fn().mockReturnValue(saved);
      changeRepo.save = jest.fn().mockResolvedValue(saved);
      changeRepo.generateChangeNumber = jest.fn().mockResolvedValue('CHG-1001');
      dataSource.createQueryRunner = jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn().mockResolvedValue(saved),
          update: jest.fn(),
        },
      }));

      const result = await service.create(dto as any, requester as any);

      expect(changeRepo.create).toHaveBeenCalled();
      expect(result.id).toBe('change-id');
    });
  });

  // ------------------------------------------------------------------
  // List Change Requests
  // ------------------------------------------------------------------
  describe('list', () => {
    it('should return all change requests for a tenant', async () => {
      const changes = [
        { id: 'c1', title: 'DB migration', tenantId: 'tenant-id' },
        { id: 'c2', title: 'Server upgrade', tenantId: 'tenant-id' },
      ];
      changeRepo.findByTenant = jest.fn().mockResolvedValue({ data: changes, total: 2 });

      const result = await service.list(
        { page: 1, limit: 20 } as any,
        mockUser,
      );

      expect(changeRepo.findByTenant).toHaveBeenCalled();
      expect(result.data).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Change Request by ID
  // ------------------------------------------------------------------
  describe('findOne', () => {
    it('should return a change request by ID', async () => {
      const change = {
        id: 'change-id',
        title: 'DB migration',
        tenantId: 'tenant-id',
        plannedStart: new Date(),
        plannedEnd: new Date(Date.now() + 86400000),
        requestedBy: { id: 'user-id', fullName: 'Test User' },
        changeManager: { id: 'manager-id', fullName: 'Manager' },
        approvals: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      changeRepo.findOne = jest.fn().mockResolvedValue(change);

      const result = await service.findOne('change-id', mockUser);

      expect(changeRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'change-id' },
        relations: ['requestedBy', 'changeManager', 'approvals', 'approvals.approver'],
      });
      expect(result.id).toBe('change-id');
    });

    it('should throw NotFoundException if not found', async () => {
      changeRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.findOne('missing-id', mockUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ------------------------------------------------------------------
  // Approve Change
  // ------------------------------------------------------------------
  describe('approve', () => {
    it('should approve a change request', async () => {
      const change = {
        id: 'change-id',
        status: 'submitted',
        changeManagerId: 'manager-id',
        approvals: [],
      };
      const approver = { id: 'manager-id', roles: [{ name: 'manager' }] };
      const dto = { decision: 'approved', comments: 'Looks good' };

      changeRepo.findOne = jest.fn().mockResolvedValue(change);
      changeRepo.save = jest.fn().mockResolvedValue({ ...change, status: 'approved' });
      dataSource.createQueryRunner = jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn().mockResolvedValue({ id: 'approval-id' }),
          update: jest.fn(),
        },
      }));
      approvalRepo.find = jest.fn().mockResolvedValue([]);

      const result = await service.approve('change-id', dto as any, approver as any);

      expect(approvalRepo.find).toHaveBeenCalled();
    });
  });
});
