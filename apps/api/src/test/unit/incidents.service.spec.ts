/**
 * Incidents Service Unit Tests
 * Covers ticket lifecycle, SLA clock, AI triage integration, audit trail.
 */
import { IncidentsService } from '../../modules/incidents/incidents.service';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { TicketStatus } from '../../modules/incidents/enums/ticket-status.enum';
import { TICKET_STATUS_TRANSITIONS } from '../../modules/incidents/enums/ticket-status.enum';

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
    generateTicketNumber: jest.fn(
      overrides.generateTicketNumber ?? jest.fn().mockResolvedValue('INC-1001')
    ),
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

const mockAdminUser: any = {
  id: 'admin-id',
  email: 'admin@acme.com',
  tenantId: 'tenant-id',
  fullName: 'Admin User',
  roles: [{ name: 'admin' }],
};

const mockTechnicianUser: any = {
  id: 'tech-id',
  email: 'tech@acme.com',
  tenantId: 'tenant-id',
  fullName: 'Tech User',
  roles: [{ name: 'technician' }],
};

const makeTicket = (overrides: Record<string, any> = {}) => ({
  id: 'ticket-1',
  ticketNumber: 'INC-1001',
  tenantId: 'tenant-id',
  title: 'Test ticket',
  description: 'Test description',
  status: TicketStatus.NEW,
  priorityId: 'pri-1',
  categoryId: 'cat-1',
  requesterId: 'user-id',
  assigneeId: null,
  createdAt: new Date('2026-01-01T10:00:00Z'),
  updatedAt: new Date('2026-01-01T10:00:00Z'),
  slaDueAt: new Date('2026-01-01T14:00:00Z'),
  slaBreachedAt: undefined,
  slaPausedAt: undefined,
  slaPausedDurationMinutes: 0,
  isSlaBreached: false,
  aiConfidence: {},
  aiRequiresConfirmation: true,
  source: 'portal',
  priority: { id: 'pri-1', name: 'P3 - Medium', level: 3 },
  category: { id: 'cat-1', name: 'Hardware' },
  requester: { id: 'user-id', fullName: 'Test User' },
  assignee: null,
  comments: [],
  attachments: [],
  audit: [],
  ...overrides,
});

describe('IncidentsService', () => {
  let service: IncidentsService;
  let ticketRepo: any;
  let priorityRepo: any;
  let categoryRepo: any;
  let commentRepo: any;
  let attachmentRepo: any;
  let auditRepo: any;
  let userRepo: any;
  let aiClient: any;
  let dataSource: any;
  let eventService: any;
  let attachmentsService: any;
  let outboxService: any;

  beforeEach(() => {
    jest.clearAllMocks();

    ticketRepo = mockRepo();
    priorityRepo = mockRepo();
    categoryRepo = mockRepo();
    commentRepo = mockRepo();
    attachmentRepo = mockRepo();
    auditRepo = mockRepo();
    userRepo = mockRepo();

    dataSource = {
      createQueryRunner: jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn().mockResolvedValue(undefined),
          update: jest.fn().mockResolvedValue(undefined),
        },
      })),
    } as any;

    aiClient = {
      triage: jest.fn().mockResolvedValue({
        suggestions: {
          categoryId: 'cat-1',
          priorityId: 'pri-1',
          assigneeId: 'tech-id',
          confidence: { category: 0.9, priority: 0.85, assignee: 0.8 },
        },
        requiresConfirmation: false,
        fallback: false,
      }),
    };

    eventService = {
      publishTicketCreated: jest.fn().mockResolvedValue(undefined),
    };

    attachmentsService = {
      uploadFile: jest.fn().mockResolvedValue({
        filename: 'file.txt',
        storagePath: 'attachments/ticket-1/file.txt',
      }),
      scanForViruses: jest.fn().mockResolvedValue('clean'),
    };

    outboxService = {
      saveEventInTransaction: jest.fn().mockResolvedValue(undefined),
    };

    service = new IncidentsService(
      ticketRepo,
      priorityRepo,
      categoryRepo,
      commentRepo,
      attachmentRepo,
      auditRepo,
      userRepo,
      aiClient,
      dataSource,
      eventService,
      outboxService,
      attachmentsService
    ) as any;
  });

  // ------------------------------------------------------------------
  // Create Ticket
  // ------------------------------------------------------------------
  describe('create', () => {
    it('should create a ticket with default priority P3', async () => {
      const dto = { title: 'Email outage', description: 'Email is down' } as any;
      const requester = { ...mockUser, tenantId: 'tenant-id' } as any;

      priorityRepo.findOne = jest.fn().mockResolvedValue(null); // no explicit priority
      priorityRepo.findOne = jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({
        id: 'pri-3',
        name: 'P3 - Medium',
        tenantId: 'tenant-id',
        slaResolutionMinutes: 240,
      });
      categoryRepo.findOne = jest.fn().mockResolvedValue(null);
      ticketRepo.generateTicketNumber = jest.fn().mockResolvedValue('INC-1001');
      ticketRepo.create = jest.fn().mockReturnValue({ id: 'ticket-1' });
      dataSource.createQueryRunner = jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn().mockResolvedValue({
            id: 'ticket-1',
            ticketNumber: 'INC-1001',
            tenantId: 'tenant-id',
            title: 'Email outage',
            description: 'Email is down',
            requesterId: 'user-id',
            categoryId: null,
            priorityId: 'pri-3',
            status: TicketStatus.NEW,
            source: 'portal',
            slaDueAt: new Date(),
            aiConfidence: {},
            aiRequiresConfirmation: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            requester: { id: 'user-id', fullName: 'Test User' },
            priority: null,
            category: null,
            comments: [],
            attachments: [],
            audit: [],
          }),
          update: jest.fn(),
        },
      }));
      auditRepo.save = jest.fn().mockResolvedValue({});

      const result = await service.create(dto, requester);

      expect(ticketRepo.generateTicketNumber).toHaveBeenCalledWith('tenant-id');
      expect(result.ticketNumber).toBe('INC-1001');
      expect(aiClient.triage).toHaveBeenCalled();
      expect(outboxService.saveEventInTransaction).toHaveBeenCalled();
    });

    it('should use specified priority and category', async () => {
      const dto = {
        title: 'Email outage',
        description: 'Email is down',
        priorityId: 'pri-1',
        categoryId: 'cat-1',
      } as any;
      const requester = { ...mockUser, tenantId: 'tenant-id' } as any;

      priorityRepo.findOne = jest.fn().mockResolvedValue({
        id: 'pri-1',
        name: 'P1 - Critical',
        tenantId: 'tenant-id',
        slaResolutionMinutes: 15,
      });
      categoryRepo.findOne = jest.fn().mockResolvedValue({
        id: 'cat-1',
        name: 'Infrastructure',
        tenantId: 'tenant-id',
      });
      ticketRepo.generateTicketNumber = jest.fn().mockResolvedValue('INC-1002');
      ticketRepo.create = jest.fn().mockReturnValue({ id: 'ticket-2' });
      dataSource.createQueryRunner = jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn().mockResolvedValue({
            id: 'ticket-2',
            ticketNumber: 'INC-1002',
            tenantId: 'tenant-id',
            title: 'Email outage',
            description: 'Email is down',
            requesterId: 'user-id',
            categoryId: 'cat-1',
            priorityId: 'pri-1',
            status: TicketStatus.NEW,
            source: 'portal',
            slaDueAt: new Date(),
            aiConfidence: {},
            aiRequiresConfirmation: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            requester: { id: 'user-id', fullName: 'Test User' },
            priority: { id: 'pri-1', name: 'P1 - Critical', level: 1 },
            category: { id: 'cat-1', name: 'Infrastructure' },
            comments: [],
            attachments: [],
            audit: [],
          }),
          update: jest.fn(),
        },
      }));
      auditRepo.save = jest.fn().mockResolvedValue({});

      const result = await service.create(dto, requester);

      expect(result.ticketNumber).toBe('INC-1002');
      expect(result.priority.id).toBe('pri-1');
      expect(result.category.id).toBe('cat-1');
    });
  });

  // ------------------------------------------------------------------
  // List Tickets
  // ------------------------------------------------------------------
  describe('list', () => {
    it('should return paginated tickets for a tenant', async () => {
      const tickets = [
        {
          id: 't1',
          ticketNumber: 'INC-1001',
          tenantId: 'tenant-id',
          title: 'Ticket 1',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 't2',
          ticketNumber: 'INC-1002',
          tenantId: 'tenant-id',
          title: 'Ticket 2',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      ticketRepo.findByTenant = jest.fn().mockResolvedValue({
        data: tickets,
        meta: { page: 1, limit: 20, total: 2 },
      });

      const result = await service.list({ page: 1, limit: 20 } as any, mockAdminUser);

      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
    });

    it('should filter requester to their own tickets', async () => {
      const tickets = [
        {
          id: 't1',
          ticketNumber: 'INC-1001',
          tenantId: 'tenant-id',
          title: 'Ticket 1',
          requesterId: 'user-id',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      ticketRepo.findByTenant = jest.fn().mockResolvedValue({
        data: tickets,
        meta: { page: 1, limit: 20, total: 1 },
      });

      const result = await service.list({ page: 1, limit: 20 } as any, mockUser);

      expect(ticketRepo.findByTenant).toHaveBeenCalledWith(
        'tenant-id',
        expect.objectContaining({ assigneeId: 'user-id' })
      );
      expect(result.data).toHaveLength(1);
    });

    it('should allow admin to see all tickets', async () => {
      const tickets = [
        {
          id: 't1',
          ticketNumber: 'INC-1001',
          tenantId: 'tenant-id',
          requesterId: 'other-id',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      ticketRepo.findByTenant = jest.fn().mockResolvedValue({
        data: tickets,
        meta: { page: 1, limit: 20, total: 1 },
      });

      const result = await service.list({ page: 1, limit: 20 } as any, mockAdminUser);

      expect(result.data).toHaveLength(1);
    });
  });

  // ------------------------------------------------------------------
  // Get Ticket by ID
  // ------------------------------------------------------------------
  describe('findOne', () => {
    it('should return a ticket by ID', async () => {
      const ticket = makeTicket();
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      const result = await service.findOne('ticket-1', mockAdminUser);

      expect(ticketRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'ticket-1', tenantId: 'tenant-id' },
        relations: [
          'priority',
          'category',
          'assignee',
          'requester',
          'comments',
          'attachments',
          'audit',
        ],
      });
      expect(result.id).toBe('ticket-1');
    });

    it('should throw NotFoundException when ticket not found', async () => {
      ticketRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.findOne('missing-id', mockAdminUser)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when requester views another ticket', async () => {
      const ticket = makeTicket({ requesterId: 'other-id' });
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      await expect(service.findOne('ticket-1', mockUser)).rejects.toThrow(ForbiddenException);
    });

    it('should allow requester to view their own ticket', async () => {
      const ticket = makeTicket({ requesterId: 'user-id' });
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      const result = await service.findOne('ticket-1', mockUser);

      expect(result.id).toBe('ticket-1');
    });
  });

  // ------------------------------------------------------------------
  // Update Ticket
  // ------------------------------------------------------------------
  describe('update', () => {
    it('should update ticket status with valid transition', async () => {
      const ticket = makeTicket({ status: TicketStatus.NEW, assigneeId: 'tech-id' });
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);
      dataSource.createQueryRunner = jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          update: jest.fn().mockResolvedValue(undefined),
        },
      }));
      ticketRepo.findOne = jest.fn().mockResolvedValue({
        ...ticket,
        status: TicketStatus.ASSIGNED,
        createdAt: new Date(),
      });

      const result = await service.update(
        'ticket-1',
        { status: TicketStatus.ASSIGNED } as any,
        mockTechnicianUser
      );

      expect(ticketRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'ticket-1', tenantId: 'tenant-id' },
      });
      expect(result.status).toBe(TicketStatus.ASSIGNED);
    });

    it('should throw ForbiddenException when requester tries to update', async () => {
      const ticket = makeTicket();
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      await expect(
        service.update('ticket-1', { status: TicketStatus.ASSIGNED } as any, mockUser)
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid status transition', async () => {
      const ticket = makeTicket({ status: TicketStatus.CLOSED, assigneeId: 'admin-id' });
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      await expect(
        service.update('ticket-1', { status: TicketStatus.NEW } as any, mockAdminUser)
      ).rejects.toThrow(BadRequestException);
    });

    it('should update assignee when technician updates ticket', async () => {
      const ticket = makeTicket({
        status: TicketStatus.ASSIGNED,
        assigneeId: 'tech-id',
        assignee: { id: 'tech-id', fullName: 'Tech User' },
      });
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);
      userRepo.findOne = jest.fn().mockResolvedValue({
        id: 'tech-id',
        tenantId: 'tenant-id',
        email: 'tech@acme.com',
      });
      dataSource.createQueryRunner = jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          update: jest.fn().mockResolvedValue(undefined),
        },
      }));
      ticketRepo.findOne = jest.fn().mockResolvedValue({
        ...ticket,
        assigneeId: 'tech-id',
        assignee: { id: 'tech-id', fullName: 'Tech User' },
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.update(
        'ticket-1',
        { assigneeId: 'tech-id' } as any,
        mockTechnicianUser
      );

      expect(result.assignee?.id).toBe('tech-id');
    });
  });

  // ------------------------------------------------------------------
  // Add Comment
  // ------------------------------------------------------------------
  describe('addComment', () => {
    it('should add a public comment', async () => {
      const ticket = makeTicket();
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);
      commentRepo.create = jest.fn().mockReturnValue({ id: 'comment-1' });
      commentRepo.save = jest.fn().mockResolvedValue({ id: 'comment-1' });
      ticketRepo.update = jest.fn().mockResolvedValue({});

      const result = await service.addComment(
        'ticket-1',
        { body: 'Test comment', isInternal: false } as any,
        mockUser
      );

      expect(commentRepo.create).toHaveBeenCalled();
      expect(commentRepo.save).toHaveBeenCalled();
      expect(result.id).toBe('comment-1');
    });

    it('should throw ForbiddenException when requester adds internal note', async () => {
      const ticket = makeTicket();
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      await expect(
        service.addComment('ticket-1', { body: 'Internal note', isInternal: true } as any, mockUser)
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when ticket not found', async () => {
      ticketRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.addComment('missing-id', { body: 'Test' } as any, mockUser)
      ).rejects.toThrow(NotFoundException);
    });

    it('should resume SLA when customer replies to PENDING_USER ticket', async () => {
      const ticket = makeTicket({ status: TicketStatus.PENDING_USER });
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);
      commentRepo.create = jest.fn().mockReturnValue({ id: 'comment-1' });
      commentRepo.save = jest.fn().mockResolvedValue({ id: 'comment-1' });
      ticketRepo.update = jest.fn().mockResolvedValue({});

      await service.addComment(
        'ticket-1',
        { body: 'Customer reply', isInternal: false } as any,
        mockUser
      );

      expect(ticketRepo.update).toHaveBeenCalledWith(
        { id: 'ticket-1', tenantId: 'tenant-id' },
        {
          status: TicketStatus.IN_PROGRESS,
          slaPausedAt: undefined,
        }
      );
    });
  });

  // ------------------------------------------------------------------
  // Upload Attachment
  // ------------------------------------------------------------------
  describe('uploadAttachment', () => {
    it('should upload an attachment within size limit', async () => {
      const ticket = makeTicket();
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);
      attachmentRepo.create = jest.fn().mockReturnValue({ id: 'attach-1' });
      attachmentRepo.save = jest.fn().mockResolvedValue({ id: 'attach-1' });

      const file = {
        fieldname: 'file',
        originalname: 'screenshot.png',
        encoding: '7bit',
        mimetype: 'image/png',
        size: 1024,
        destination: '/tmp',
        filename: 'screenshot.png',
        path: __filename,
        buffer: Buffer.from('test'),
      } as any;

      const result = await service.uploadAttachment('ticket-1', file, mockUser);

      expect(attachmentsService.uploadFile).toHaveBeenCalled();
      expect(attachmentsService.scanForViruses).toHaveBeenCalled();
      expect(result.id).toBe('attach-1');
    });

    it('should throw BadRequestException when file exceeds 25MB', async () => {
      const ticket = makeTicket();
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      const file = {
        fieldname: 'file',
        originalname: 'large.zip',
        encoding: '7bit',
        mimetype: 'application/zip',
        size: 26 * 1024 * 1024, // 26MB
        destination: '/tmp',
        filename: 'large.zip',
        path: '/tmp/large.zip',
        buffer: Buffer.alloc(26 * 1024 * 1024),
      } as any;

      await expect(service.uploadAttachment('ticket-1', file, mockUser)).rejects.toThrow(
        BadRequestException
      );
    });

    it('should throw NotFoundException when ticket not found', async () => {
      ticketRepo.findOne = jest.fn().mockResolvedValue(null);

      const file = {
        fieldname: 'file',
        originalname: 'test.txt',
        encoding: '7bit',
        mimetype: 'text/plain',
        size: 1024,
        destination: '/tmp',
        filename: 'test.txt',
        path: '/tmp/test.txt',
        buffer: Buffer.from('test'),
      } as any;

      await expect(service.uploadAttachment('missing-id', file, mockUser)).rejects.toThrow(
        NotFoundException
      );
    });
  });

  // ------------------------------------------------------------------
  // Apply AI Suggestions
  // ------------------------------------------------------------------
  describe('applyAiSuggestions', () => {
    it('should apply AI suggestions when confidence is high', async () => {
      ticketRepo.update = jest.fn().mockResolvedValue({});

      await (service as any).applyAiSuggestions('ticket-1', 'tenant-id', {
        suggestions: {
          categoryId: 'cat-1',
          priorityId: 'pri-1',
          assigneeId: 'tech-id',
          confidence: { category: 0.9, priority: 0.85, assignee: 0.8 },
        },
        requiresConfirmation: false,
        fallback: false,
      } as any);

      expect(ticketRepo.update).toHaveBeenCalledWith(
        { id: 'ticket-1', tenantId: 'tenant-id' },
        {
          aiConfidence: { category: 0.9, priority: 0.85, assignee: 0.8 },
          aiRequiresConfirmation: false,
          categoryId: 'cat-1',
          priorityId: 'pri-1',
          assigneeId: 'tech-id',
        }
      );
    });

    it('should not apply AI suggestions when requires confirmation', async () => {
      ticketRepo.update = jest.fn().mockResolvedValue({});

      await (service as any).applyAiSuggestions('ticket-1', 'tenant-id', {
        suggestions: {
          categoryId: 'cat-1',
          priorityId: 'pri-1',
          assigneeId: 'tech-id',
          confidence: { category: 0.4, priority: 0.3, assignee: 0.2 },
        },
        requiresConfirmation: true,
        fallback: false,
      } as any);

      expect(ticketRepo.update).toHaveBeenCalledWith(
        { id: 'ticket-1', tenantId: 'tenant-id' },
        {
          aiConfidence: { category: 0.4, priority: 0.3, assignee: 0.2 },
          aiRequiresConfirmation: true,
        }
      );
    });
  });

  // ------------------------------------------------------------------
  // Calculate SLA Due Date
  // ------------------------------------------------------------------
  describe('calculateSlaDueDate', () => {
    it('should calculate due date based on priority SLA minutes', async () => {
      const priority = { id: 'pri-1', slaResolutionMinutes: 60 } as any;
      const fromDate = new Date('2026-01-01T10:00:00Z');

      // @ts-ignore - testing private method
      const result = service.calculateSlaDueDate(priority, fromDate);

      expect(result).toEqual(new Date(fromDate.getTime() + 60 * 60 * 1000));
    });

    it('should return fromDate when priority is null', async () => {
      const fromDate = new Date('2026-01-01T10:00:00Z');

      // @ts-ignore - testing private method
      const result = service.calculateSlaDueDate(null, fromDate);

      expect(result).toEqual(fromDate);
    });
  });

  // ------------------------------------------------------------------
  // Validate Status Transition
  // ------------------------------------------------------------------
  describe('validateStatusTransition', () => {
    it('should allow valid status transition', async () => {
      expect(() =>
        (service as any).validateStatusTransition(TicketStatus.NEW, TicketStatus.ASSIGNED)
      ).not.toThrow();
    });

    it('should throw BadRequestException for invalid transition', async () => {
      expect(() =>
        (service as any).validateStatusTransition(TicketStatus.CLOSED, TicketStatus.NEW)
      ).toThrow(BadRequestException);
    });
  });

  // ------------------------------------------------------------------
  // Get Categories
  // ------------------------------------------------------------------
  describe('getCategories', () => {
    it('should return active categories for a tenant', async () => {
      const categories = [
        { id: 'cat-1', name: 'Hardware', tenantId: 'tenant-id', isActive: true },
        { id: 'cat-2', name: 'Software', tenantId: 'tenant-id', isActive: true },
      ];
      categoryRepo.find = jest.fn().mockResolvedValue(categories);

      const result = await service.getCategories('tenant-id');

      expect(categoryRepo.find).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-id', isActive: true },
        order: { sortOrder: 'ASC', name: 'ASC' },
      });
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Priorities
  // ------------------------------------------------------------------
  describe('getPriorities', () => {
    it('should return active priorities for a tenant', async () => {
      const priorities = [
        { id: 'pri-1', name: 'P1 - Critical', tenantId: 'tenant-id', isActive: true },
        { id: 'pri-2', name: 'P2 - High', tenantId: 'tenant-id', isActive: true },
      ];
      priorityRepo.find = jest.fn().mockResolvedValue(priorities);

      const result = await service.getPriorities('tenant-id');

      expect(priorityRepo.find).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-id', isActive: true },
        order: { level: 'ASC' },
      });
      expect(result).toHaveLength(2);
    });
  });
});
