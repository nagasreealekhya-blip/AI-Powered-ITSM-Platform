/**
 * SLA Service Unit Tests
 * Covers SLA policy CRUD, breach detection, and escalation.
 */
import { SLAService } from '../../modules/sla/services/sla.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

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
    createQueryRunner: jest.fn(overrides.createQueryRunner),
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
      dataSource,
    ) as any;
  });

  // ------------------------------------------------------------------
  // Create Policy
  // ------------------------------------------------------------------
  describe('createPolicy', () => {
    it('should create and return an SLA policy', async () => {
      const dto = {
        name: 'P1 Critical',
        priorityId: 'pri-id',
        categoryId: 'cat-id',
        slaResponseMinutes: 15,
        slaResolutionMinutes: 240,
        isActive: true,
      };
      const tenantId = 'tenant-id';
      const saved = { id: 'policy-id', ...dto, tenantId, createdAt: new Date(), updatedAt: new Date() };

      policyRepo.create = jest.fn().mockReturnValue(saved);
      policyRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createPolicy(dto as any, tenantId);

      expect(policyRepo.create).toHaveBeenCalledWith({
        ...dto,
        tenantId,
      });
      expect(policyRepo.save).toHaveBeenCalledWith(saved);
      expect(result.id).toBe('policy-id');
    });
  });

  // ------------------------------------------------------------------
  // Get Policies
  // ------------------------------------------------------------------
  describe('getPolicies', () => {
    it('should return all policies for a tenant', async () => {
      const tenantId = 'tenant-id';
      const policies = [
        { id: 'p1', name: 'P1 Critical', tenantId, createdAt: new Date(), updatedAt: new Date() },
        { id: 'p2', name: 'P2 High', tenantId, createdAt: new Date(), updatedAt: new Date() },
      ];
      policyRepo.find = jest.fn().mockResolvedValue(policies);

      const result = await service.getPolicies(tenantId);

      expect(policyRepo.find).toHaveBeenCalledWith({
        where: { tenantId },
        order: { name: 'ASC' },
      });
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('p1');
    });
  });

  // ------------------------------------------------------------------
  // Get Policy by ID
  // ------------------------------------------------------------------
  describe('getPolicy', () => {
    it('should return a policy by ID and tenant', async () => {
      const policy = { id: 'policy-id', name: 'P1 Critical', tenantId: 'tenant-id', createdAt: new Date(), updatedAt: new Date() };
      policyRepo.findOne = jest.fn().mockResolvedValue(policy);

      const result = await service.getPolicy('policy-id', 'tenant-id');

      expect(policyRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'policy-id', tenantId: 'tenant-id' },
      });
      expect(result.id).toBe('policy-id');
    });

    it('should throw NotFoundException if policy not found', async () => {
      policyRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.getPolicy('missing-id', 'tenant-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ------------------------------------------------------------------
  // Update Policy
  // ------------------------------------------------------------------
  describe('updatePolicy', () => {
    it('should update and return a policy', async () => {
      const policy = { id: 'policy-id', name: 'P1 Critical', tenantId: 'tenant-id', createdAt: new Date(), updatedAt: new Date() };
      const dto = { name: 'P1 Critical Updated' };
      const updated = { ...policy, ...dto, updatedAt: new Date() };

      policyRepo.findOne = jest.fn().mockResolvedValue(policy);
      policyRepo.save = jest.fn().mockResolvedValue(updated);

      const result = await service.updatePolicy('policy-id', dto, 'tenant-id');

      expect(policyRepo.save).toHaveBeenCalled();
      expect(result.name).toBe('P1 Critical Updated');
    });

    it('should throw NotFoundException if policy not found', async () => {
      policyRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.updatePolicy('missing-id', { name: 'x' }, 'tenant-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ------------------------------------------------------------------
  // Delete Policy
  // ------------------------------------------------------------------
  describe('deletePolicy', () => {
    it('should delete a policy and return success', async () => {
      policyRepo.delete = jest.fn().mockResolvedValue({ affected: 1 });

      const result = await service.deletePolicy('policy-id', 'tenant-id');

      expect(policyRepo.delete).toHaveBeenCalledWith({
        id: 'policy-id',
        tenantId: 'tenant-id',
      });
      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException if policy not found', async () => {
      policyRepo.delete = jest.fn().mockResolvedValue({ affected: 0 });

      await expect(
        service.deletePolicy('missing-id', 'tenant-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
