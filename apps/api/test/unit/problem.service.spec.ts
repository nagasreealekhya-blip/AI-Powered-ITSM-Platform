/**
 * Unit tests — ProblemService
 * Tests problem lifecycle, incident linking, known error conversion, dashboard stats.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { ProblemService } from '../../src/modules/problems/services/problem.service';
import { Repository, DataSource } from 'typeorm';
import { Problem } from '../../src/modules/problems/entities/problem.entity';
import { KnownError } from '../../src/modules/problems/entities/known-error.entity';
import { ProblemIncidentLink } from '../../src/modules/problems/entities/problem-incident-link.entity';
import { Ticket } from '../../src/modules/incidents/entities/ticket.entity';
import { KBArticle } from '../../src/modules/kb/entities/kb-article.entity';
import { User } from '../../src/modules/auth/entities/user.entity';
import { ProblemStatus } from '../../src/modules/problems/enums/problem-status.enum';
import { ProblemSeverity } from '../../src/modules/problems/enums/problem-severity.enum';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('ProblemService', () => {
  let service: ProblemService;
  let problemRepo: any;
  let knownErrorRepo: Repository<KnownError>;
  let linkRepo: Repository<ProblemIncidentLink>;
  let ticketRepo: Repository<Ticket>;

  const mockUser: User = {
    id: 'user-1',
    tenantId: 'tenant-1',
    email: 'manager@corp.com',
    firstName: 'Maya',
    lastName: 'Chen',
    fullName: 'Maya Chen',
    roles: ['manager'],
    permissions: ['problems:create', 'problems:read', 'problems:update'],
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

  beforeEach(async () => {
    problemRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      generateProblemNumber: jest.fn().mockResolvedValue('PRB-0001'),
      getDashboardStats: jest.fn().mockResolvedValue({ open: 2, investigating: 1 }),
    };

    knownErrorRepo = {
      save: jest.fn(),
      findOne: jest.fn(),
    };

    linkRepo = {
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      delete: jest.fn(),
    };

    ticketRepo = {
      findOne: jest.fn(),
    };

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
        ProblemService,
        { provide: 'ProblemRepository', useValue: problemRepo },
        { provide: 'KnownErrorRepository', useValue: knownErrorRepo },
        { provide: 'ProblemIncidentLinkRepository', useValue: linkRepo },
        { provide: 'TicketRepository', useValue: ticketRepo },
        { provide: 'KBArticleRepository', useValue: { save: jest.fn() } },
        { provide: 'UserRepository', useValue: { findOne: jest.fn() } },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<ProblemService>(ProblemService);
  });

  describe('create', () => {
    it('should create a problem with auto-generated number', async () => {
      const dto = {
        title: 'Recurring Exchange outages',
        description: 'Multiple P1 incidents for email downtime',
        severity: ProblemSeverity.HIGH,
        linkedIncidentIds: [],
      };

      problemRepo.create.mockImplementation((input) => input);
      problemRepo.save.mockResolvedValue({
        id: 'problem-1',
        problemNumber: 'PRB-0001',
        ...dto,
        status: ProblemStatus.OPEN,
        tenantId: 'tenant-1',
        createdById: mockUser.id,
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

      expect(result.problemNumber).toBe('PRB-0001');
      expect(result.status).toBe(ProblemStatus.OPEN);
      expect(problemRepo.generateProblemNumber).toHaveBeenCalledWith('tenant-1');
    });
  });

  describe('list', () => {
    it('should return paginated problems for tenant', async () => {
      problemRepo.findByTenant.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });

      const result = await service.list(
        { page: 1, limit: 20 },
        mockUser,
      );

      expect(result.meta.total).toBe(0);
      expect(problemRepo.findByTenant).toHaveBeenCalledWith('tenant-1', expect.objectContaining({ page: 1, limit: 20 }));
    });
  });

  describe('findOne', () => {
    it('should return problem with relations', async () => {
      const problem = {
        id: 'problem-1',
        problemNumber: 'PRB-0001',
        title: 'Test Problem',
        description: 'Test desc',
        status: ProblemStatus.OPEN,
        severity: ProblemSeverity.HIGH,
        rootCause: null,
        workaround: null,
        createdBy: { id: 'user-1', fullName: 'Maya Chen' },
        linkedIncidentCount: 0,
        knownError: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      problemRepo.findOne.mockResolvedValue(problem as any);

      const result = await service.findOne('problem-1', mockUser);

      expect(result.id).toBe('problem-1');
      expect(result.problemNumber).toBe('PRB-0001');
    });

    it('should throw NotFoundException for missing problem', async () => {
      problemRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne('missing', mockUser)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update root cause and status', async () => {
      const problem = {
        id: 'problem-1',
        status: ProblemStatus.OPEN,
        rootCause: null,
        resolvedAt: null,
        closedAt: null,
      };
      problemRepo.findOne.mockResolvedValue(problem as any);

      const mockQueryRunner = {
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        manager: { save: jest.fn().mockResolvedValue({}) },
      };
      (service as any).dataSource.createQueryRunner.mockReturnValue(mockQueryRunner);

      problemRepo.findOne.mockResolvedValueOnce(problem as any).mockResolvedValue({
        ...problem,
        status: ProblemStatus.INVESTIGATING,
        rootCause: 'DNS misconfiguration',
      } as any);

      const result = await service.update(
        'problem-1',
        { rootCause: 'DNS misconfiguration', status: ProblemStatus.INVESTIGATING },
        mockUser,
      );

      expect(mockQueryRunner.manager.save).toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid status transition', async () => {
      const problem = {
        id: 'problem-1',
        status: ProblemStatus.OPEN,
      };
      problemRepo.findOne.mockResolvedValue(problem as any);

      const mockQueryRunner = {
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        manager: { save: jest.fn() },
      };
      (service as any).dataSource.createQueryRunner.mockReturnValue(mockQueryRunner);

      // OPEN -> CLOSED is allowed, but OPEN -> KNOWN_ERROR without investigation is not
      // Actually OPEN -> KNOWN_ERROR is not in transitions
      await expect(
        service.update('problem-1', { status: ProblemStatus.KNOWN_ERROR }, mockUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('linkIncident', () => {
    it('should link an incident to a problem', async () => {
      const problem = { id: 'problem-1', problemNumber: 'PRB-0001' };
      const incident = {
        id: 'incident-1',
        ticketNumber: 'INC-1001',
        title: 'Email down',
        status: 'new',
      };

      problemRepo.findOne.mockResolvedValue(problem as any);
      ticketRepo.findOne.mockResolvedValue(incident as any);
      linkRepo.findOne.mockResolvedValue(null);
      linkRepo.save.mockResolvedValue({ id: 'link-1' });

      const result = await service.linkIncident(
        'problem-1',
        { incidentId: 'incident-1', linkReason: 'Same root cause' },
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(result.linkId).toBe('link-1');
      expect(linkRepo.save).toHaveBeenCalledWith({
        problemId: 'problem-1',
        incidentId: 'incident-1',
        linkedAt: expect.any(Date),
        linkedById: mockUser.id,
        linkReason: 'Same root cause',
      });
    });

    it('should throw BadRequestException if already linked', async () => {
      const problem = { id: 'problem-1' };
      problemRepo.findOne.mockResolvedValue(problem as any);
      linkRepo.findOne.mockResolvedValue({ id: 'existing-link' });

      await expect(
        service.linkIncident(
          'problem-1',
          { incidentId: 'incident-1' },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('convertToKnownError', () => {
    it('should convert problem to known error', async () => {
      const problem = {
        id: 'problem-1',
        problemNumber: 'PRB-0001',
        status: ProblemStatus.INVESTIGATING,
        rootCause: 'DNS misconfiguration',
        knownError: null,
        isKnownError: false,
      };
      problemRepo.findOne.mockResolvedValue(problem as any);
      problemRepo.save.mockResolvedValue({});
      knownErrorRepo.save.mockResolvedValue({ id: 'ke-1' });

      const result = await service.convertToKnownError(
        'problem-1',
        { errorSummary: 'DNS fails under load' },
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(result.knownErrorId).toBe('ke-1');
      expect(knownErrorRepo.save).toHaveBeenCalledWith({
        problemId: 'problem-1',
        errorSummary: 'DNS fails under load',
        kbArticleId: null,
        createdById: mockUser.id,
      });
    });

    it('should throw if root cause not documented', async () => {
      const problem = {
        id: 'problem-1',
        status: ProblemStatus.INVESTIGATING,
        rootCause: null,
        knownError: null,
        isKnownError: false,
      };
      problemRepo.findOne.mockResolvedValue(problem as any);

      await expect(
        service.convertToKnownError(
          'problem-1',
          { errorSummary: 'Test' },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw if already a known error', async () => {
      const problem = {
        id: 'problem-1',
        status: ProblemStatus.KNOWN_ERROR,
        rootCause: 'Test',
        knownError: { id: 'ke-1' },
        isKnownError: true,
      };
      problemRepo.findOne.mockResolvedValue(problem as any);

      await expect(
        service.convertToKnownError(
          'problem-1',
          { errorSummary: 'Test' },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getDashboardStats', () => {
    it('should return problem counts by status', async () => {
      problemRepo.getDashboardStats.mockResolvedValue({
        open: 5,
        investigating: 3,
        known_error: 2,
        closed: 10,
      });

      const result = await service.getDashboardStats(mockUser);

      expect(result.open).toBe(5);
      expect(result.investigating).toBe(3);
      expect(result.known_error).toBe(2);
      expect(result.closed).toBe(10);
    });
  });
});
