/**
 * Catalog Service Unit Tests
 * Covers service CRUD, service request submission, approval, and fulfillment.
 */
import { CatalogService } from '../../modules/catalog/services/catalog.service';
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
    getCategories: jest.fn(overrides.getCategories ?? jest.fn().mockResolvedValue([])),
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

describe('CatalogService', () => {
  let service: CatalogService;
  let serviceRepo: any;
  let serviceRequestRepo: any;
  let userRepo: any;
  let dataSource: any;

  beforeEach(() => {
    jest.clearAllMocks();

    serviceRepo = mockRepo();
    serviceRequestRepo = mockRepo();
    userRepo = mockRepo();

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

    service = new CatalogService(
      serviceRepo,
      serviceRequestRepo,
      userRepo,
      dataSource,
    ) as any;
  });

  // ------------------------------------------------------------------
  // Create Service
  // ------------------------------------------------------------------
  describe('createService', () => {
    it('should create and return a service', async () => {
      const dto = {
        name: 'Laptop Request',
        category: 'Hardware',
        description: 'Request a new laptop',
        isActive: true,
        requiresApproval: true,
        formSchema: { fields: [] },
      };
      const tenantId = 'tenant-id';
      const saved = { id: 'service-id', ...dto, tenantId, createdAt: new Date(), updatedAt: new Date() };

      serviceRepo.create = jest.fn().mockReturnValue(saved);
      serviceRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createService(dto as any, tenantId);

      expect(serviceRepo.create).toHaveBeenCalledWith({
        ...dto,
        tenantId,
        slug: 'laptop-request',
      });
      expect(result.id).toBe('service-id');
    });
  });

  // ------------------------------------------------------------------
  // Get Services
  // ------------------------------------------------------------------
  describe('getServices', () => {
    it('should return all services for a tenant', async () => {
      const tenantId = 'tenant-id';
      const services = [
        { id: 's1', name: 'Laptop Request', tenantId },
        { id: 's2', name: 'Access Request', tenantId },
      ];
      serviceRepo.findByTenant = jest.fn().mockResolvedValue(services);

      const result = await service.getServices(
        { page: 1, limit: 20 } as any,
        tenantId,
      );

      expect(serviceRepo.findByTenant).toHaveBeenCalledWith(tenantId, {
        page: 1,
        limit: 20,
        category: undefined,
        search: undefined,
        isActive: undefined,
        sortBy: undefined,
        sortOrder: undefined,
      });
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Service by ID
  // ------------------------------------------------------------------
  describe('getService', () => {
    it('should return a service by ID', async () => {
      const service_ = { id: 'service-id', name: 'Laptop Request', tenantId: 'tenant-id', createdAt: new Date(), updatedAt: new Date() };
      serviceRepo.findOne = jest.fn().mockResolvedValue(service_);

      const result = await service.getService('service-id', 'tenant-id');

      expect(serviceRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'service-id', tenantId: 'tenant-id' },
      });
      expect(result.id).toBe('service-id');
    });

    it('should throw NotFoundException if service not found', async () => {
      serviceRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.getService('missing-id', 'tenant-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ------------------------------------------------------------------
  // Submit Service Request
  // ------------------------------------------------------------------
  describe('submitServiceRequest', () => {
    it('should submit a service request', async () => {
      const dto = {
        serviceId: 'service-id',
        formData: { laptopType: 'MacBook Pro' },
      };
      const requester = { id: 'user-id', tenantId: 'tenant-id', email: 'user@acme.com' };
      const saved = { id: 'sr-id', ...dto, requesterId: 'user-id', tenantId: 'tenant-id', createdAt: new Date(), updatedAt: new Date() };

      serviceRequestRepo.create = jest.fn().mockReturnValue(saved);
      serviceRequestRepo.save = jest.fn().mockResolvedValue(saved);
      serviceRepo.findOne = jest.fn().mockResolvedValue({ id: 'service-id', requiresApproval: false, isActive: true });

      const result = await service.submitServiceRequest(dto as any, requester as any);

      expect(serviceRequestRepo.create).toHaveBeenCalled();
      expect(result.id).toBe('sr-id');
    });
  });
});
