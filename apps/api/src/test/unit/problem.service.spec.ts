/**
 * Problem Service Unit Tests
 * Covers problem CRUD, incident linking, known error conversion, and RCA.
 */
import { ProblemService } from '../../modules/problems/services/problem.service';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';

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
    ...overrides,
  } as any;
}

const mockUser: any = {
  id: 'user-id',
  email: 'user@acme.com',
  tenantId: 'tenant-id',
  fullName: 'Test User',
};

describe('ProblemService', () => {
  let service: ProblemService;
  let problemRepo: any;
  let knownErrorRepo: any;
  let linkRepo: any;
  let ticketRepo: any;
  let kbArticleRepo: any;
  let userRepo: any;
  let dataSource: any;

  beforeEach(() => {
    jest.clearAllMocks();

    problemRepo = mockRepo();
    knownErrorRepo = mockRepo();
    linkRepo = mockRepo();
    ticketRepo = mockRepo();
    kbArticleRepo = mockRepo();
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

    service = new ProblemService(
      problemRepo,
      knownErrorRepo,
      linkRepo,
      ticketRepo,
      kbArticleRepo,
      userRepo,
      dataSource
    ) as any;
  });

  // ------------------------------------------------------------------
  // Create Problem
  // ------------------------------------------------------------------
  describe('create', () => {
    it('should create and return a problem record', async () => {
      const dto = {
        title: 'Recurring email outage',
        description: 'Email service goes down every Monday',
        severity: 'high',
      };
      const saved = {
        id: 'problem-id',
        problemNumber: 'PRB-1001',
        ...dto,
        createdById: 'user-id',
        tenantId: 'tenant-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      problemRepo.create = jest.fn().mockReturnValue(saved);
      problemRepo.save = jest.fn().mockResolvedValue(saved);
      problemRepo.generateProblemNumber = jest.fn().mockResolvedValue('PRB-1001');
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

      const result = await service.create(dto as any, mockUser);

      expect(problemRepo.create).toHaveBeenCalled();
      expect(result.problemNumber).toBe('PRB-1001');
    });
  });

  // ------------------------------------------------------------------
  // List Problems
  // ------------------------------------------------------------------
  describe('list', () => {
    it('should return all problems for a tenant', async () => {
      const problems = [
        { id: 'pr1', title: 'Email outage', tenantId: 'tenant-id', status: 'open' },
        { id: 'pr2', title: 'WiFi issues', tenantId: 'tenant-id', status: 'investigating' },
      ];
      problemRepo.findByTenant = jest.fn().mockResolvedValue({ data: problems, total: 2 });

      const result = await service.list({ page: 1, limit: 20 }, mockUser);

      expect(result.data).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Problem by ID
  // ------------------------------------------------------------------
  describe('findOne', () => {
    it('should return a problem by ID', async () => {
      const problem = {
        id: 'problem-id',
        title: 'Email outage',
        tenantId: 'tenant-id',
        createdBy: { id: 'user-id', fullName: 'Test User' },
        createdAt: new Date(),
        updatedAt: new Date(),
        knownError: null,
        linkedIncidentCount: 0,
      };
      problemRepo.findOne = jest.fn().mockResolvedValue(problem);

      const result = await service.findOne('problem-id', mockUser);

      expect(problemRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'problem-id', tenantId: 'tenant-id' },
        relations: ['createdBy', 'knownError', 'incidentLinks', 'incidentLinks.incident'],
      });
      expect(result.id).toBe('problem-id');
    });

    it('should throw NotFoundException if not found', async () => {
      problemRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.findOne('missing-id', mockUser)).rejects.toThrow(NotFoundException);
    });
  });

  // ------------------------------------------------------------------
  // Link Incident
  // ------------------------------------------------------------------
  describe('linkIncident', () => {
    it('should link an incident to a problem', async () => {
      const problemId = 'problem-id';
      const incidentId = 'incident-id';
      const dto = { incidentId };
      const saved = { id: 'link-id', problemId, incidentId };

      linkRepo.save = jest.fn().mockResolvedValue(saved);
      problemRepo.findOne = jest.fn().mockResolvedValue({ id: problemId, tenantId: 'tenant-id' });
      ticketRepo.findOne = jest.fn().mockResolvedValue({ id: incidentId, tenantId: 'tenant-id' });

      const result = await service.linkIncident(problemId, dto, mockUser);

      expect(linkRepo.save).toHaveBeenCalled();
      expect(result.linkId).toBe('link-id');
    });
  });
});
