/**
 * SLA Service Unit Tests
 * Covers SLA policy CRUD, SLA due date calculation, breach detection,
 * escalation, and metrics.
 */
import { SLAService } from '../../modules/sla/services/sla.service';
import { NotFoundException } from '@nestjs/common';
import { TicketStatus } from '../../modules/incidents/enums/ticket-status.enum';
import { CreateSLAPolicyDto } from '../../modules/sla/dto/create-sla-policy.dto';
import { UpdateSLAPolicyDto } from '../../modules/sla/dto/update-sla-policy.dto';
import { ReportFormat } from '../../modules/analytics/entities/custom-report.entity';

function mockRepo(overrides: Record<string, any> = {}) {
  return {
    findOne: jest.fn(overrides.findOne ?? jest.fn().mockResolvedValue(null)),
    find: jest.fn(overrides.find ?? jest.fn().mockResolvedValue([])),
    create: jest.fn(overrides.create ?? ((d: any) => d)),
    save: jest.fn(overrides.save ?? jest.fn().mockResolvedValue(undefined)),
    update: jest.fn(overrides.update),
    delete: jest.fn(overrides.delete),
    createQueryBuilder: jest.fn(overrides.createQueryBuilder),
    ...overrides,
  } as any;
}

describe('SLAService', () => {
  let service: SLAService;
  let policyRepo: any;
  let breachRepo: any;
  let escalationRepo: any;
  let ticketRepo: any;
  let priorityRepo: any;
  let categoryRepo: any;
  let dataSource: any;

  beforeEach(() => {
    jest.clearAllMocks();

    policyRepo = mockRepo();
    breachRepo = mockRepo();
    escalationRepo = mockRepo();
    ticketRepo = mockRepo();
    priorityRepo = mockRepo();
    categoryRepo = mockRepo();

    dataSource = {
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

    service = new SLAService(
      policyRepo,
      breachRepo,
      escalationRepo,
      ticketRepo,
      priorityRepo,
      categoryRepo,
      dataSource
    ) as any;
  });

  // ------------------------------------------------------------------
  // Create Policy
  // ------------------------------------------------------------------
  describe('createPolicy', () => {
    it('should create and return an SLA policy', async () => {
      const dto = {
        name: 'P1 Critical',
        priorityId: 'pri-1',
        categoryId: 'cat-1',
        responseMinutes: 15,
        resolutionMinutes: 240,
        isActive: true,
      } as any;
      const tenantId = 'tenant-id';
      const saved = {
        id: 'policy-1',
        ...dto,
        tenantId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      policyRepo.create = jest.fn().mockReturnValue(saved);
      policyRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createPolicy(dto, tenantId);

      expect(policyRepo.create).toHaveBeenCalledWith({ ...dto, tenantId });
      expect(result.id).toBe('policy-1');
    });
  });

  // ------------------------------------------------------------------
  // Get Policies
  // ------------------------------------------------------------------
  describe('getPolicies', () => {
    it('should return all policies for a tenant', async () => {
      const policies = [
        {
          id: 'p1',
          name: 'P1 Critical',
          tenantId: 'tenant-id',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'p2',
          name: 'P2 High',
          tenantId: 'tenant-id',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      policyRepo.find = jest.fn().mockResolvedValue(policies);

      const result = await service.getPolicies('tenant-id');

      expect(policyRepo.find).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-id' },
        order: { name: 'ASC' },
      });
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Policy by ID
  // ------------------------------------------------------------------
  describe('getPolicy', () => {
    it('should return a policy by ID and tenant', async () => {
      const policy = {
        id: 'policy-1',
        name: 'P1 Critical',
        tenantId: 'tenant-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      policyRepo.findOne = jest.fn().mockResolvedValue(policy);

      const result = await service.getPolicy('policy-1', 'tenant-id');

      expect(policyRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'policy-1', tenantId: 'tenant-id' },
      });
      expect(result.id).toBe('policy-1');
    });

    it('should throw NotFoundException when policy not found', async () => {
      policyRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.getPolicy('policy-1', 'tenant-id')).rejects.toThrow(NotFoundException);
    });
  });

  // ------------------------------------------------------------------
  // Update Policy
  // ------------------------------------------------------------------
  describe('updatePolicy', () => {
    it('should update and return a policy', async () => {
      const policy = {
        id: 'policy-1',
        name: 'P1 Critical',
        tenantId: 'tenant-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const dto = { name: 'P1 Critical Updated' } as any;
      const updated = { ...policy, ...dto, updatedAt: new Date() };
      policyRepo.findOne = jest.fn().mockResolvedValue(policy);
      policyRepo.save = jest.fn().mockResolvedValue(updated);

      const result = await service.updatePolicy('policy-1', dto, 'tenant-id');

      expect(policyRepo.save).toHaveBeenCalled();
      expect(result.name).toBe('P1 Critical Updated');
    });

    it('should throw NotFoundException when policy not found', async () => {
      policyRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.updatePolicy('policy-1', { name: 'x' } as any, 'tenant-id')
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ------------------------------------------------------------------
  // Delete Policy
  // ------------------------------------------------------------------
  describe('deletePolicy', () => {
    it('should delete a policy and return success', async () => {
      policyRepo.delete = jest.fn().mockResolvedValue({ affected: 1 });

      const result = await service.deletePolicy('policy-1', 'tenant-id');

      expect(policyRepo.delete).toHaveBeenCalledWith({
        id: 'policy-1',
        tenantId: 'tenant-id',
      });
      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException when policy not found', async () => {
      policyRepo.delete = jest.fn().mockResolvedValue({ affected: 0 });

      await expect(service.deletePolicy('policy-1', 'tenant-id')).rejects.toThrow(
        NotFoundException
      );
    });
  });

  // ------------------------------------------------------------------
  // Calculate SLA Due Date
  // ------------------------------------------------------------------
  describe('calculateSlaDueDate', () => {
    it('should return null when no matching policy', async () => {
      policyRepo.createQueryBuilder = jest.fn().mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      });

      const result = await service.calculateSlaDueDate('tenant-id');

      expect(result.policy).toBeNull();
      expect(result.dueAt).toBeNull();
    });

    it('should match priority+category policy', async () => {
      const policy = {
        id: 'pol-1',
        tenantId: 'tenant-id',
        priorityId: 'pri-1',
        categoryId: 'cat-1',
        isActive: true,
        resolutionMinutes: 60,
      };
      policyRepo.createQueryBuilder = jest.fn().mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([policy]),
      });

      const fromDate = new Date('2026-01-01T10:00:00Z');
      const result = await service.calculateSlaDueDate('tenant-id', 'pri-1', 'cat-1', fromDate);

      expect(result.policy).toEqual(policy);
      expect(result.dueAt).toEqual(new Date(fromDate.getTime() + 60 * 60 * 1000));
    });

    it('should fall back to priority-only policy', async () => {
      const policy = {
        id: 'pol-1',
        tenantId: 'tenant-id',
        priorityId: 'pri-1',
        categoryId: null,
        isActive: true,
        resolutionMinutes: 120,
      };
      policyRepo.createQueryBuilder = jest.fn().mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([policy]),
      });

      const result = await service.calculateSlaDueDate('tenant-id', 'pri-1', undefined);

      expect(result.policy).toEqual(policy);
      expect(result.dueAt).toBeInstanceOf(Date);
    });

    it('should fall back to category-only policy', async () => {
      const policy = {
        id: 'pol-1',
        tenantId: 'tenant-id',
        priorityId: null,
        categoryId: 'cat-1',
        isActive: true,
        resolutionMinutes: 180,
      };
      policyRepo.createQueryBuilder = jest.fn().mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([policy]),
      });

      const result = await service.calculateSlaDueDate('tenant-id', undefined, 'cat-1');

      expect(result.policy).toEqual(policy);
    });

    it('should fall back to catch-all policy', async () => {
      const policy = {
        id: 'pol-1',
        tenantId: 'tenant-id',
        priorityId: null,
        categoryId: null,
        isActive: true,
        resolutionMinutes: 480,
      };
      policyRepo.createQueryBuilder = jest.fn().mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([policy]),
      });

      const result = await service.calculateSlaDueDate('tenant-id');

      expect(result.policy).toEqual(policy);
    });
  });

  // ------------------------------------------------------------------
  // Detect Breaches
  // ------------------------------------------------------------------
  describe('detectBreaches', () => {
    it('should detect breached tickets and create breach records', async () => {
      const now = new Date();
      const pastDue = new Date(now.getTime() - 3600000); // 1 hour ago
      const ticket = {
        id: 'ticket-1',
        ticketNumber: 'INC-1001',
        tenantId: 'tenant-id',
        slaDueAt: pastDue,
        slaBreachedAt: undefined,
        slaPausedAt: undefined,
        slaPausedDurationMinutes: 0,
        status: TicketStatus.NEW,
        priority: {},
        category: {},
      };
      ticketRepo.find = jest.fn().mockResolvedValue([ticket]);
      breachRepo.findOne = jest.fn().mockResolvedValue(null);
      breachRepo.create = jest.fn().mockReturnValue({
        id: 'breach-1',
        ticketId: 'ticket-1',
        breachType: 'resolution',
        breachedAt: now,
        escalated: false,
        createdAt: now,
      });
      breachRepo.save = jest.fn().mockResolvedValue({
        id: 'breach-1',
        ticketId: 'ticket-1',
        breachType: 'resolution',
        breachedAt: now,
        escalated: false,
        createdAt: now,
      });
      ticketRepo.update = jest.fn().mockResolvedValue({});

      const result = await service.detectBreaches('tenant-id');

      expect(breachRepo.create).toHaveBeenCalled();
      expect(breachRepo.save).toHaveBeenCalled();
      expect(ticketRepo.update).toHaveBeenCalledWith(
        { id: 'ticket-1', tenantId: 'tenant-id' },
        {
          slaBreachedAt: expect.any(Date),
        }
      );
      expect(result).toHaveLength(1);
    });

    it('should not create duplicate breaches', async () => {
      const now = new Date();
      const pastDue = new Date(now.getTime() - 3600000);
      const ticket = {
        id: 'ticket-1',
        ticketNumber: 'INC-1001',
        tenantId: 'tenant-id',
        slaDueAt: pastDue,
        slaBreachedAt: undefined,
        slaPausedAt: undefined,
        slaPausedDurationMinutes: 0,
        status: TicketStatus.NEW,
        priority: {},
        category: {},
      };
      ticketRepo.find = jest.fn().mockResolvedValue([ticket]);
      breachRepo.findOne = jest.fn().mockResolvedValue({ id: 'existing-breach' });

      const result = await service.detectBreaches('tenant-id');

      expect(breachRepo.create).not.toHaveBeenCalled();
      expect(result).toHaveLength(0);
    });

    it('should return empty array when no breaches', async () => {
      ticketRepo.find = jest.fn().mockResolvedValue([]);

      const result = await service.detectBreaches('tenant-id');

      expect(result).toEqual([]);
    });

    it('should account for paused time in breach detection', async () => {
      const now = new Date();
      const slaDueAt = new Date(now.getTime() - 1800000); // 30 min ago
      const pausedDuration = 60; // 60 min pause extends due date by 1 hour
      const ticket = {
        id: 'ticket-1',
        ticketNumber: 'INC-1001',
        tenantId: 'tenant-id',
        slaDueAt,
        slaBreachedAt: undefined,
        slaPausedAt: new Date(now.getTime() - 7200000),
        slaPausedDurationMinutes: pausedDuration,
        status: TicketStatus.PENDING_USER,
        priority: {},
        category: {},
      };
      ticketRepo.find = jest.fn().mockResolvedValue([ticket]);
      breachRepo.findOne = jest.fn().mockResolvedValue(null);

      const result = await service.detectBreaches('tenant-id');

      // effectiveDueAt = slaDueAt + 60min = now - 30min + 60min = now + 30min (not breached yet)
      expect(breachRepo.create).not.toHaveBeenCalled();
      expect(result).toHaveLength(0);
    });
  });

  // ------------------------------------------------------------------
  // Get Breaches
  // ------------------------------------------------------------------
  describe('getBreaches', () => {
    it('should return all breaches for a tenant', async () => {
      const breaches = [
        {
          id: 'b1',
          tenantId: 'tenant-id',
          breachedAt: new Date(),
          createdAt: new Date(),
        },
        {
          id: 'b2',
          tenantId: 'tenant-id',
          breachedAt: new Date(),
          createdAt: new Date(),
        },
      ];
      breachRepo.find = jest.fn().mockResolvedValue(breaches);

      const result = await service.getBreaches('tenant-id');

      expect(breachRepo.find).toHaveBeenCalledWith({
        where: { ticket: { tenantId: 'tenant-id' } },
        relations: ['ticket', 'policy'],
        order: { breachedAt: 'DESC' },
      });
      expect(result).toHaveLength(2);
    });

    it('should return escalated breaches only', async () => {
      breachRepo.find = jest.fn().mockResolvedValue([]);

      const result = await service.getBreaches('tenant-id', true);

      expect(breachRepo.find).toHaveBeenCalledWith({
        where: { ticket: { tenantId: 'tenant-id' }, escalated: true },
        relations: ['ticket', 'policy'],
        order: { breachedAt: 'DESC' },
      });
      expect(result).toEqual([]);
    });
  });

  // ------------------------------------------------------------------
  // Escalate Breach
  // ------------------------------------------------------------------
  describe('escalateBreach', () => {
    it('should escalate a breach to manager', async () => {
      const breach = {
        id: 'breach-1',
        ticket: { ticketNumber: 'INC-1001', tenantId: 'tenant-id' },
        escalated: false,
      };
      breachRepo.findOne = jest.fn().mockResolvedValue(breach);
      escalationRepo.find = jest.fn().mockResolvedValue([]);
      breachRepo.update = jest.fn().mockResolvedValue({});

      const result = await service.escalateBreach('breach-1', 'tenant-id');

      expect(breachRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'breach-1', ticket: { tenantId: 'tenant-id' } },
        relations: ['ticket'],
      });
      expect(escalationRepo.find).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-id', isActive: true },
        order: { level: 'ASC' },
      });
      expect(breachRepo.update).toHaveBeenCalledWith('breach-1', {
        escalated: true,
        escalatedAt: expect.any(Date),
      });
      expect(result.success).toBe(true);
      expect(result.escalatedTo).toBe('manager');
    });

    it('should use first escalation rule when available', async () => {
      const breach = {
        id: 'breach-1',
        ticket: { ticketNumber: 'INC-1001', tenantId: 'tenant-id' },
        escalated: false,
      };
      breachRepo.findOne = jest.fn().mockResolvedValue(breach);
      escalationRepo.find = jest
        .fn()
        .mockResolvedValue([
          { id: 'esc-1', tenantId: 'tenant-id', notifyRole: 'technician', level: 1 },
        ]);
      breachRepo.update = jest.fn().mockResolvedValue({});

      const result = await service.escalateBreach('breach-1', 'tenant-id');

      expect(result.escalatedTo).toBe('technician');
    });

    it('should return already escalated if breach already escalated', async () => {
      const breach = {
        id: 'breach-1',
        ticket: { ticketNumber: 'INC-1001', tenantId: 'tenant-id' },
        escalated: true,
      };
      breachRepo.findOne = jest.fn().mockResolvedValue(breach);

      const result = await service.escalateBreach('breach-1', 'tenant-id');

      expect(result.success).toBe(true);
      expect(result.escalatedTo).toBe('already escalated');
      expect(breachRepo.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when breach not found', async () => {
      breachRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.escalateBreach('breach-1', 'tenant-id')).rejects.toThrow(
        NotFoundException
      );
    });
  });
});
