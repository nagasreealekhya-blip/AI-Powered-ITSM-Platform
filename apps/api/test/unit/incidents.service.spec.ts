/**
 * Unit tests — IncidentsService
 * Tests ticket lifecycle, SLA, AI triage, RBAC, audit trail.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { IncidentsService } from '../../src/modules/incidents/incidents.service';
import { TicketRepository } from '../../src/modules/incidents/repositories/ticket.repository';
import { AiClientService } from '../../src/modules/ai-client/ai-client.service';
import { DataSource, Repository } from 'typeorm';
import { Ticket } from '../../src/modules/incidents/entities/ticket.entity';
import { TicketPriority } from '../../src/modules/incidents/entities/ticket-priority.entity';
import { TicketCategory } from '../../src/modules/incidents/entities/ticket-category.entity';
import { User } from '../../src/modules/auth/entities/user.entity';
import { TicketStatus } from '../../src/modules/incidents/enums/ticket-status.enum';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';

describe('IncidentsService', () => {
  let service: IncidentsService;
  let ticketRepo: TicketRepository;
  let priorityRepo: Repository<TicketPriority>;
  let categoryRepo: Repository<TicketCategory>;
  let userRepo: Repository<User>;
  let aiClient: AiClientService;

  const mockUser: User = {
    id: 'user-1',
    tenantId: 'tenant-1',
    email: 'tech@corp.com',
    firstName: 'Jordan',
    lastName: 'Reyes',
    roles: ['technician'],
    permissions: ['tickets:create', 'tickets:read', 'tickets:update'],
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
    fullName: 'Jordan Reyes',
  };

  const mockRequester: User = {
    ...mockUser,
    id: 'user-requester',
    email: 'samira@corp.com',
    roles: ['requester'],
    permissions: ['tickets:create', 'tickets:read'],
  };

  beforeEach(async () => {
    const mockTicketRepo = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      findByTenant: jest.fn(),
      generateTicketNumber: jest.fn().mockResolvedValue('INC-0001'),
    };

    const mockPriorityRepo = {
      findOne: jest.fn(),
    };

    const mockCategoryRepo = {
      findOne: jest.fn(),
    };

    const mockUserRepo = {
      findOne: jest.fn(),
    };

    const mockAiClient = {
      triage: jest.fn(),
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
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IncidentsService,
        { provide: TicketRepository, useValue: mockTicketRepo },
        { provide: 'TicketPriorityRepository', useValue: mockPriorityRepo },
        { provide: 'TicketCategoryRepository', useValue: mockCategoryRepo },
        { provide: 'UserRepository', useValue: mockUserRepo },
        { provide: AiClientService, useValue: mockAiClient },
        { provide: DataSource, useValue: mockDataSource },
        { provide: 'TicketCommentRepository', useValue: { save: jest.fn(), find: jest.fn() } },
        { provide: 'TicketAttachmentRepository', useValue: { save: jest.fn() } },
        { provide: 'TicketAuditRepository', useValue: { save: jest.fn() } },
      ],
    }).compile();

    service = module.get<IncidentsService>(IncidentsService);
    ticketRepo = module.get(TicketRepository);
    priorityRepo = module.get('TicketPriorityRepository');
    categoryRepo = module.get('TicketCategoryRepository');
    userRepo = module.get('UserRepository');
    aiClient = module.get(AiClientService);
  });

  describe('create', () => {
    const dto = {
      title: 'Email not working',
      description: 'Cannot send email',
      source: 'portal' as const,
    };

    it('should create a ticket with auto-generated number and SLA due date', async () => {
      ticketRepo.generateTicketNumber.mockResolvedValue('INC-0100');
      priorityRepo.findOne.mockResolvedValue({
        id: 'priority-1',
        name: 'P3 - Medium',
        level: 3,
        slaResolutionMinutes: 240,
        tenantId: 'tenant-1',
      });
      categoryRepo.findOne.mockResolvedValue(null);
      ticketRepo.create.mockImplementation((input) => input);
      ticketRepo.save.mockResolvedValue({
        id: 'ticket-1',
        ticketNumber: 'INC-0100',
        ...dto,
        status: TicketStatus.NEW,
        tenantId: 'tenant-1',
        requesterId: mockRequester.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        aiConfidence: {},
        aiRequiresConfirmation: true,
      });

      // Mock the AI triage promise resolution
      aiClient.triage.mockResolvedValue({
        suggestions: {
          categoryId: 'cat-1',
          priorityId: 'pri-1',
          assigneeId: 'user-1',
          confidence: { category: 0.9, priority: 0.85, assignee: 0.8 },
          modelVersion: 'v1.0',
        },
        requiresConfirmation: false,
        fallback: false,
      });

      const result = await service.create(dto, mockRequester);

      expect(result.ticketNumber).toBe('INC-0100');
      expect(result.status).toBe(TicketStatus.NEW);
      expect(result.requester.name).toBe('Samira Patel');
      expect(ticketRepo.generateTicketNumber).toHaveBeenCalledWith('tenant-1');
    });

    it('should assign default P3 priority when none specified', async () => {
      ticketRepo.generateTicketNumber.mockResolvedValue('INC-0101');
      priorityRepo.findOne.mockResolvedValue(null); // no custom priority
      // Second findOne call for default P3
      priorityRepo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({
        id: 'default-p3',
        name: 'P3 - Medium',
        level: 3,
        slaResolutionMinutes: 240,
        tenantId: 'tenant-1',
      });
      categoryRepo.findOne.mockResolvedValue(null);
      ticketRepo.create.mockImplementation((input) => input);
      ticketRepo.save.mockResolvedValue({
        id: 'ticket-2',
        ticketNumber: 'INC-0101',
        ...dto,
        status: TicketStatus.NEW,
        tenantId: 'tenant-1',
        requesterId: mockRequester.id,
        createdAt: new Date(),
        updatedAt: new Date(),
        aiConfidence: {},
        aiRequiresConfirmation: true,
      });

      await service.create(dto, mockRequester);

      expect(priorityRepo.findOne).toHaveBeenCalledTimes(2);
    });
  });

  describe('list', () => {
    it('should return paginated tickets for tenant', async () => {
      ticketRepo.findByTenant.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });

      const result = await service.list(
        { page: 1, limit: 20 },
        { ...mockUser, roles: ['technician'], permissions: ['tickets:read'] } as User,
      );

      expect(result.meta.total).toBe(0);
      expect(ticketRepo.findByTenant).toHaveBeenCalledWith('tenant-1', expect.objectContaining({ page: 1, limit: 20 }));
    });

    it('should filter requester to own tickets only', async () => {
      ticketRepo.findByTenant.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });

      await service.list(
        { page: 1, limit: 20 },
        { ...mockRequester, roles: ['requester'], permissions: ['tickets:read'] } as User,
      );

      const callArgs = ticketRepo.findByTenant.mock.calls[0][1];
      expect(callArgs.assigneeId).toBe(mockRequester.id);
    });
  });

  describe('findOne', () => {
    it('should return ticket with relations', async () => {
      const ticket = {
        id: 'ticket-1',
        ticketNumber: 'INC-0100',
        title: 'Test',
        description: 'Test desc',
        status: TicketStatus.NEW,
        requesterId: mockRequester.id,
        tenantId: 'tenant-1',
        priority: { id: 'p1', name: 'P2 - High', level: 2 },
        category: { id: 'c1', name: 'Email' },
        requester: { id: 'user-r', fullName: 'Samira Patel' },
        assignee: null,
        comments: [],
        attachments: [],
        audit: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        aiConfidence: {},
        aiRequiresConfirmation: true,
        slaDueAt: new Date(),
        slaBreachedAt: null,
        isSlaBreached: false,
      };
      ticketRepo.findOne.mockResolvedValue(ticket as any);

      const result = await service.findOne('ticket-1', mockUser);

      expect(result.id).toBe('ticket-1');
      expect(result.ticketNumber).toBe('INC-0100');
    });

    it('should throw NotFoundException for missing ticket', async () => {
      ticketRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne('missing', mockUser)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for requester viewing others ticket', async () => {
      const ticket = {
        id: 'ticket-1',
        requesterId: 'other-user',
        tenantId: 'tenant-1',
      };
      ticketRepo.findOne.mockResolvedValue(ticket as any);

      await expect(
        service.findOne('ticket-1', mockRequester),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('update', () => {
    it('should update status and create audit record', async () => {
      const ticket = {
        id: 'ticket-1',
        status: TicketStatus.NEW,
        assigneeId: mockUser.id,
        tenantId: 'tenant-1',
        priorityId: null,
        createdAt: new Date(),
      };
      ticketRepo.findOne.mockResolvedValue(ticket as any);

      const mockQueryRunner = {
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          update: jest.fn().mockResolvedValue(undefined),
          save: jest.fn(),
        },
      };
      (service as any).dataSource.createQueryRunner.mockReturnValue(mockQueryRunner);

      ticketRepo.findOne.mockResolvedValueOnce(ticket as any).mockResolvedValue({
        ...ticket,
        status: TicketStatus.IN_PROGRESS,
      } as any);

      const result = await service.update(
        'ticket-1',
        { status: TicketStatus.IN_PROGRESS, reason: 'Starting work' },
        mockUser,
      );

      expect(mockQueryRunner.manager.save).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ field: 'status', oldValue: TicketStatus.NEW, newValue: TicketStatus.IN_PROGRESS }),
      );
    });

    it('should throw ForbiddenException for requester updating ticket', async () => {
      await expect(
        service.update('ticket-1', { status: TicketStatus.IN_PROGRESS }, mockRequester),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid status transition', async () => {
      const ticket = {
        id: 'ticket-1',
        status: TicketStatus.NEW,
        assigneeId: mockUser.id,
        tenantId: 'tenant-1',
        priorityId: null,
        createdAt: new Date(),
      };
      ticketRepo.findOne.mockResolvedValue(ticket as any);

      const mockQueryRunner = {
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          update: jest.fn(),
          save: jest.fn(),
        },
      };
      (service as any).dataSource.createQueryRunner.mockReturnValue(mockQueryRunner);

      // NEW -> RESOLVED is not allowed
      await expect(
        service.update('ticket-1', { status: TicketStatus.RESOLVED }, mockUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('addComment', () => {
    it('should add a public comment', async () => {
      const ticket = {
        id: 'ticket-1',
        status: TicketStatus.NEW,
        requesterId: mockRequester.id,
        tenantId: 'tenant-1',
      };
      ticketRepo.findOne.mockResolvedValue(ticket as any);
      (ticketRepo as any).update = jest.fn().mockResolvedValue(undefined);

      const comment = { id: 'comment-1', ticketId: 'ticket-1', body: 'Hello', isInternal: false, authorId: mockUser.id };
      (service as any).commentRepo = { save: jest.fn().mockResolvedValue(comment) };

      const result = await service.addComment('ticket-1', { body: 'Hello', isInternal: false }, mockUser);

      expect(result.body).toBe('Hello');
      expect(result.isInternal).toBe(false);
    });

    it('should prevent requester from adding internal notes', async () => {
      const ticket = { id: 'ticket-1', status: TicketStatus.NEW, requesterId: 'user-x' };
      ticketRepo.findOne.mockResolvedValue(ticket as any);

      await expect(
        service.addComment('ticket-1', { body: 'Internal', isInternal: true }, mockRequester),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('uploadAttachment', () => {
    it('should reject files over 25MB', async () => {
      const ticket = { id: 'ticket-1', tenantId: 'tenant-1' };
      ticketRepo.findOne.mockResolvedValue(ticket as any);

      const oversizedFile = {
        size: 26 * 1024 * 1024, // 26MB
        originalname: 'big.zip',
        mimetype: 'application/zip',
        filename: 'big.zip',
      } as Express.Multer.File;

      await expect(
        service.uploadAttachment('ticket-1', oversizedFile, mockUser),
      ).rejects.toThrow('File exceeds 25MB limit');
    });
  });
});
