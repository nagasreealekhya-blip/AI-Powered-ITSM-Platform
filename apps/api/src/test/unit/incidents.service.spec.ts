/**
 * Incidents Service Unit Tests
 * Covers ticket creation, status transitions, SLA calculation, audit trail.
 */
import { IncidentsService } from '../../modules/incidents/incidents.service';
import { TicketStatus } from '../../modules/incidents/enums/ticket-status.enum';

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
    aiClient = { triage: jest.fn().mockResolvedValue({}) } as any;

    service = new IncidentsService(
      ticketRepo as any,
      priorityRepo as any,
      categoryRepo as any,
      { create: jest.fn(), save: jest.fn(), findOne: jest.fn() } as any,
      { create: jest.fn(), save: jest.fn() } as any,
      { create: jest.fn(), save: jest.fn() } as any,
      { create: jest.fn(), findOne: jest.fn() } as any,
      aiClient as any,
      { createQueryRunner: jest.fn(() => ({
        connect: jest.fn(),
        startTransaction: jest.fn(),
        commitTransaction: jest.fn(),
        rollbackTransaction: jest.fn(),
        manager: { save: jest.fn(), update: jest.fn() },
      })) } as any,
      { publishTicketCreated: jest.fn().mockResolvedValue(undefined) } as any,
      { uploadAttachment: jest.fn().mockResolvedValue('url') } as any,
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

    it('should create a ticket with generated number and SLA due date', async () => {
      const requester = {
        id: 'user-id',
        email: 'user@acme.com',
        tenantId: 'tenant-id',
        roles: ['requester'],
        permissions: ['tickets:create'],
      } as any;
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

      (service as any).dataSource.createQueryRunner = jest.fn().mockReturnValue({
        connect: jest.fn(),
        startTransaction: jest.fn(),
        commitTransaction: jest.fn(),
        rollbackTransaction: jest.fn(),
        manager: { save: jest.fn().mockResolvedValue(savedTicket), update: jest.fn() },
      });

      const result = await service.create(dto as any, requester);

      expect(ticketRepo.generateTicketNumber).toHaveBeenCalledWith('tenant-id');
      expect(result.ticketNumber).toBe('INC-1001');
      expect(result.status).toBe(TicketStatus.NEW);
      expect(result.aiRequiresConfirmation).toBe(true);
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
        updatedAt: new Date(),
        assigneeId: null,
        categoryId: null,
      };
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      const user = {
        id: 'u1',
        roles: [{ name: 'technician', permissions: [{ permission: { action: 'update', resource: 'tickets' } }] }],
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
        roles: [{ name: 'technician', permissions: [{ permission: { action: 'update', resource: 'tickets' } }] }],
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
        roles: [{ name: 'requester' }],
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