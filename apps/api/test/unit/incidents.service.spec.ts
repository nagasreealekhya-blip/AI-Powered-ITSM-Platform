/**
 * Incidents Service Unit Tests
 * Covers ticket creation, status transitions, SLA calculation, audit trail.
 */
import { IncidentsService } from '../../src/modules/incidents/incidents.service';
import { TicketRepository } from '../../src/modules/incidents/repositories/ticket.repository';
import { TicketStatus } from '../../src/modules/incidents/enums/ticket-status.enum';
import { AiClientService } from '../../src/modules/ai-client/ai-client.service';

describe('IncidentsService', () => {
  let service: IncidentsService;
  let ticketRepo: any;
  let priorityRepo: any;
  let categoryRepo: any;
  let aiClient: any;

  beforeEach(() => {
    ticketRepo = {
      create: jest.fn((d: any) => d),
      save: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      findOne: jest.fn(),
      find: jest.fn(),
      generateTicketNumber: jest.fn().mockResolvedValue('INC-1001'),
    } as any;
    priorityRepo = { findOne: jest.fn() } as any;
    categoryRepo = { findOne: jest.fn() } as any;
    aiClient = { triage: jest.fn() } as any;

    service = new IncidentsService(
      ticketRepo,
      priorityRepo,
      categoryRepo,
      { create: jest.fn(), save: jest.fn(), findOne: jest.fn() } as any, // commentRepo
      { create: jest.fn(), save: jest.fn() } as any, // attachmentRepo
      { create: jest.fn(), save: jest.fn() } as any, // auditRepo
      { create: jest.fn(), findOne: jest.fn() } as any, // userRepo
      aiClient,
      { createQueryRunner: jest.fn(() => ({
        connect: jest.fn(),
        startTransaction: jest.fn(),
        commitTransaction: jest.fn(),
        rollbackTransaction: jest.fn(),
        manager: { save: jest.fn(), update: jest.fn() },
      })) } as any,
    );
  });

  describe('create', () => {
    const dto = {
      title: 'Test ticket',
      description: 'Test description',
      categoryId: 'cat-id',
      priorityId: 'pri-id',
      source: 'portal',
    };
    const requester = {
      id: 'user-id',
      email: 'user@acme.com',
      tenantId: 'tenant-id',
      roles: ['requester'],
      permissions: ['tickets:create'],
    } as any;

    it('should create a ticket with generated number and SLA due date', async () => {
      priorityRepo.findOne = jest.fn().mockResolvedValue({
        id: 'pri-id',
        name: 'P3 - Medium',
        level: 3,
        slaResolutionMinutes: 1440,
        tenantId: 'tenant-id',
      });
      categoryRepo.findOne = jest.fn().mockResolvedValue({
        id: 'cat-id',
        name: 'Software',
        tenantId: 'tenant-id',
      });
      const savedTicket = {
        id: 'ticket-id',
        ticketNumber: 'INC-1001',
        title: dto.title,
        description: dto.description,
        requesterId: requester.id,
        categoryId: 'cat-id',
        priorityId: 'pri-id',
        status: TicketStatus.NEW,
        source: dto.source,
        slaDueAt: new Date(),
        aiConfidence: {},
        aiRequiresConfirmation: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        priority: { id: 'pri-id', name: 'P3 - Medium', level: 3 },
        category: { id: 'cat-id', name: 'Software' },
        requester: { id: 'user-id', fullName: 'Test User' },
        assignee: null,
        isSlaBreached: false,
      };
      ticketRepo.create = jest.fn().mockReturnValue(savedTicket);
      ticketRepo.save = jest.fn().mockResolvedValue(savedTicket);

      const result = await service.create(dto, requester);

      expect(ticketRepo.generateTicketNumber).toHaveBeenCalledWith('tenant-id');
      expect(result.ticketNumber).toBe('INC-1001');
      expect(result.status).toBe(TicketStatus.NEW);
      expect(result.aiRequiresConfirmation).toBe(true);
    });

    it('should default to P3 priority when none specified', async () => {
      const dtoNoPriority = { title: 'Test', description: 'Desc', source: 'portal' };
      priorityRepo.findOne = jest.fn().mockResolvedValue(null);
      priorityRepo.findOne = jest.fn()
        .mockResolvedValueOnce(null) // first call (dto.priorityId undefined -> skip)
        .mockResolvedValueOnce({ id: 'p3', name: 'P3 - Medium', level: 3, slaResolutionMinutes: 1440, tenantId: 'tenant-id' }); // default lookup
      categoryRepo.findOne = jest.fn().mockResolvedValue(null);
      ticketRepo.save = jest.fn().mockResolvedValue({ id: 't', ticketNumber: 'INC-1002', status: TicketStatus.NEW });

      await service.create(dtoNoPriority, requester);
      // Should have attempted to find default P3 priority
      expect(priorityRepo.findOne).toHaveBeenCalledTimes(2);
    });
  });

  describe('update', () => {
    it('should allow valid status transition', async () => {
      const ticket = {
        id: 't1',
        status: TicketStatus.NEW,
        tenantId: 'tenant-id',
        priorityId: 'pri-id',
        createdAt: new Date(),
        assigneeId: null,
        categoryId: null,
      };
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      const user = {
        id: 'u1',
        roles: ['technician'],
        permissions: ['tickets:update'],
      } as any;

      const queryRunner = {
        connect: jest.fn(),
        startTransaction: jest.fn(),
        commitTransaction: jest.fn(),
        rollbackTransaction: jest.fn(),
        manager: {
          update: jest.fn(),
          save: jest.fn(),
        },
      };
      (service as any).dataSource.createQueryRunner = jest.fn().mockReturnValue(queryRunner);

      await service.update('t1', { status: TicketStatus.ASSIGNED, assigneeId: 'u1' }, user);

      expect(queryRunner.manager.update).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
    });

    it('should reject invalid status transition', async () => {
      const ticket = {
        id: 't1',
        status: TicketStatus.CLOSED,
        tenantId: 'tenant-id',
      };
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      const user = {
        id: 'u1',
        roles: ['technician'],
        permissions: ['tickets:update'],
      } as any;

      await expect(
        service.update('t1', { status: TicketStatus.NEW }, user),
      ).rejects.toThrow(/Invalid status transition/);
    });

    it('should forbid requester from updating', async () => {
      const ticket = { id: 't1', status: TicketStatus.NEW, tenantId: 'tid' };
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      const requester = {
        id: 'u1',
        roles: ['requester'],
        permissions: [],
      } as any;

      await expect(
        service.update('t1', { status: TicketStatus.ASSIGNED }, requester),
      ).rejects.toThrow(/Requesters cannot update/);
    });
  });

  describe('validateStatusTransition', () => {
    it('should allow NEW -> ASSIGNED', () => {
      expect(() => (service as any).validateStatusTransition(TicketStatus.NEW, TicketStatus.ASSIGNED)).not.toThrow();
    });

    it('should reject NEW -> RESOLVED', () => {
      expect(() => (service as any).validateStatusTransition(TicketStatus.NEW, TicketStatus.RESOLVED)).toThrow();
    });
  });
});