/**
 * Unit tests — SLAService
 * Tests SLA policy management, breach detection, escalation, pause/resume, metrics.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { SLAService } from '../../src/modules/sla/services/sla.service';
import { Repository, DataSource } from 'typeorm';
import { SLAPolicy } from '../../src/modules/sla/entities/sla-policy.entity';
import { SLABreach } from '../../src/modules/sla/entities/sla-breach.entity';
import { Escalation } from '../../src/modules/sla/entities/escalation.entity';
import { Ticket } from '../../src/modules/incidents/entities/ticket.entity';
import { TicketPriority } from '../../src/modules/incidents/entities/ticket-priority.entity';
import { TicketCategory } from '../../src/modules/incidents/entities/ticket-category.entity';
import { TicketStatus } from '../../src/modules/incidents/enums/ticket-status.enum';
import { CreateSLAPolicyDto } from '../../src/modules/sla/dto/create-sla-policy.dto';
import { UpdateSLAPolicyDto } from '../../src/modules/sla/dto/update-sla-policy.dto';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('SLAService', () => {
  let service: SLAService;
  let policyRepo: Repository<SLAPolicy>;
  let breachRepo: Repository<SLABreach>;
  let ticketRepo: Repository<Ticket>;
  let priorityRepo: Repository<TicketPriority>;
  let categoryRepo: Repository<TicketCategory>;

  const mockTenantId = 'tenant-1';

  beforeEach(async () => {
    const mockPolicyRepo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      delete: jest.fn(),
      createQueryBuilder: jest.fn(() => ({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      })),
    };

    const mockBreachRepo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
    };

    const mockTicketRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
    };

    const mockPriorityRepo = { findOne: jest.fn() };
    const mockCategoryRepo = { findOne: jest.fn() };

    const mockDataSource = {
      createQueryRunner: jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: { save: jest.fn(), update: jest.fn() },
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SLAService,
        { provide: 'SLAPolicyRepository', useValue: mockPolicyRepo },
        { provide: 'SLABreachRepository', useValue: mockBreachRepo },
        { provide: 'TicketRepository', useValue: mockTicketRepo },
        { provide: 'TicketPriorityRepository', useValue: mockPriorityRepo },
        { provide: 'TicketCategoryRepository', useValue: mockCategoryRepo },
        { provide: DataSource, useValue: mockDataSource },
        { provide: 'EscalationRepository', useValue: { find: jest.fn() } },
      ],
    }).compile();

    service = module.get<SLAService>(SLAService);
    policyRepo = module.get('SLAPolicyRepository');
    breachRepo = module.get('SLABreachRepository');
    ticketRepo = module.get('TicketRepository');
    priorityRepo = module.get('TicketPriorityRepository');
    categoryRepo = module.get('TicketCategoryRepository');
  });

  describe('createPolicy', () => {
    it('should create and return an SLA policy', async () => {
      const dto: CreateSLAPolicyDto = {
        name: 'P1 Critical - All Categories',
        responseMinutes: 15,
        resolutionMinutes: 240,
        businessHoursOnly: true,
        escalationMinutes: 60,
      };

      const savedPolicy = {
        id: 'policy-1',
        tenantId: mockTenantId,
        ...dto,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      policyRepo.create.mockReturnValue(savedPolicy);
      policyRepo.save.mockResolvedValue(savedPolicy);

      const result = await service.createPolicy(dto, mockTenantId);

      expect(policyRepo.create).toHaveBeenCalledWith({
        ...dto,
        tenantId: mockTenantId,
      });
      expect(policyRepo.save).toHaveBeenCalledWith(savedPolicy);
      expect(result.name).toBe(dto.name);
      expect(result.responseMinutes).toBe(dto.responseMinutes);
    });
  });

  describe('getPolicies', () => {
    it('should return list of policies for tenant', async () => {
      const policies = [
        { id: 'p1', name: 'P1 Policy', tenantId: mockTenantId, isActive: true },
      ];
      policyRepo.find.mockResolvedValue(policies);

      const result = await service.getPolicies(mockTenantId);

      expect(policyRepo.find).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId },
        order: { name: 'ASC' },
      });
      expect(result.length).toBe(1);
    });
  });

  describe('calculateSlaDueDate', () => {
    it('should return due date based on matched policy', async () => {
      const now = new Date('2026-12-27T09:00:00Z');
      const dueAt = new Date('2026-12-27T13:00:00Z'); // 4 hours later

      const mockPolicy = {
        id: 'policy-1',
        tenantId: mockTenantId,
        name: 'P2 High',
        responseMinutes: 60,
        resolutionMinutes: 240,
        businessHoursOnly: true,
        escalationMinutes: 60,
        isActive: true,
        priorityId: 'priority-1',
        categoryId: null,
        createdAt: now,
        updatedAt: now,
        appliesToAllPriorities: false,
        appliesToAllCategories: true,
      };

      // Mock the query builder to return policies
      const mockQB = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockPolicy]),
      };
      policyRepo.createQueryBuilder.mockReturnValue(mockQB);

      const result = await service.calculateSlaDueDate(
        mockTenantId,
        'priority-1',
        undefined,
        now,
      );

      expect(result.policy).toBeDefined();
      expect(result.dueAt).toEqual(dueAt);
    });

    it('should return null when no policy matches', async () => {
      const mockQB = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      policyRepo.createQueryBuilder.mockReturnValue(mockQB);

      const result = await service.calculateSlaDueDate(mockTenantId);

      expect(result.policy).toBeNull();
      expect(result.dueAt).toBeNull();
    });
  });

  describe('pauseSLA / resumeSLA', () => {
    it('should pause SLA clock', async () => {
      ticketRepo.update.mockResolvedValue({});

      await service.pauseSLA('ticket-1');

      expect(ticketRepo.update).toHaveBeenCalledWith('ticket-1', {
        slaPausedAt: expect.any(Date),
      });
    });

    it('should resume SLA clock and accumulate paused minutes', async () => {
      const pausedAt = new Date(Date.now() - 30 * 60 * 1000); // 30 min ago
      ticketRepo.findOne.mockResolvedValue({
        id: 'ticket-1',
        slaPausedAt: pausedAt,
      } as any);
      ticketRepo.update.mockResolvedValue({});

      await service.resumeSLA('ticket-1');

      expect(ticketRepo.update).toHaveBeenCalledWith('ticket-1', {
        slaPausedAt: null,
        slaPausedDurationMinutes: 30,
      });
    });
  });

  describe('getMetrics', () => {
    it('should calculate SLA compliance metrics', async () => {
      const now = new Date();
      const breachedTicket = {
        id: 't1',
        ticketNumber: 'INC-0001',
        priority: { name: 'P1 - Critical' },
        createdAt: new Date(now.getTime() - 5 * 60 * 60 * 1000),
        resolvedAt: new Date(now.getTime() - 4 * 60 * 60 * 1000),
        slaBreachedAt: now,
        isSlaBreached: true,
      };
      const okTicket = {
        id: 't2',
        ticketNumber: 'INC-0002',
        priority: { name: 'P2 - High' },
        createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
        resolvedAt: new Date(now.getTime() - 1 * 60 * 60 * 1000),
        slaBreachedAt: null,
        isSlaBreached: false,
      };

      ticketRepo.find.mockResolvedValue([breachedTicket, okTicket]);

      const result = await service.getMetrics(mockTenantId);

      expect(result.totalTickets).toBe(2);
      expect(result.breachedTickets).toBe(1);
      expect(result.overallCompliancePercent).toBe(50);
      expect(result.byPriority.length).toBe(2);
    });

    it('should return 100% compliance when no tickets', async () => {
      ticketRepo.find.mockResolvedValue([]);

      const result = await service.getMetrics(mockTenantId);

      expect(result.totalTickets).toBe(0);
      expect(result.overallCompliancePercent).toBe(100);
    });
  });

  describe('getPolicy / updatePolicy / deletePolicy', () => {
    it('should throw NotFoundException for missing policy', async () => {
      policyRepo.findOne.mockResolvedValue(null);

      await expect(
        service.getPolicy('missing', mockTenantId),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.updatePolicy('missing', {} as UpdateSLAPolicyDto, mockTenantId),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.deletePolicy('missing', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
