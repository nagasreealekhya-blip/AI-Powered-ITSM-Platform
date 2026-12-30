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
    it('should create and return a service with slug', async () => {
      const dto = {
        name: 'Laptop Request',
        category: 'Hardware',
        description: 'Request a new laptop',
        isActive: true,
        requiresApproval: true,
        formSchema: { fields: [] },
      } as any;
      const tenantId = 'tenant-id';
      const saved = {
        id: 'service-id',
        ...dto,
        tenantId,
        slug: 'laptop-request',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      serviceRepo.create = jest.fn().mockReturnValue(saved);
      serviceRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createService(dto, tenantId);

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
    it('should return services for a tenant', async () => {
      const services = [
        { id: 's1', name: 'Laptop Request', tenantId: 'tenant-id' },
        { id: 's2', name: 'Access Request', tenantId: 'tenant-id' },
      ];
      serviceRepo.findByTenant = jest.fn().mockResolvedValue(services);

      const result = await service.getServices(
        { page: 1, limit: 20 } as any,
        'tenant-id',
      );

      expect(serviceRepo.findByTenant).toHaveBeenCalledWith('tenant-id', {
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
      const service_ = {
        id: 'service-id',
        name: 'Laptop Request',
        tenantId: 'tenant-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      serviceRepo.findOne = jest.fn().mockResolvedValue(service_);

      const result = await service.getService('service-id', 'tenant-id');

      expect(serviceRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'service-id', tenantId: 'tenant-id' },
      });
      expect(result.id).toBe('service-id');
    });

    it('should throw NotFoundException when service not found', async () => {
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
      } as any;
      const requester = {
        id: 'user-id',
        tenantId: 'tenant-id',
        email: 'user@acme.com',
      } as any;
      const saved = {
        id: 'sr-id',
        ...dto,
        requesterId: 'user-id',
        tenantId: 'tenant-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      serviceRequestRepo.create = jest.fn().mockReturnValue(saved);
      serviceRequestRepo.save = jest.fn().mockResolvedValue(saved);
      serviceRepo.findOne = jest.fn().mockResolvedValue({
        id: 'service-id',
        requiresApproval: false,
        isActive: true,
      });

      const result = await service.submitServiceRequest(dto, requester);

      expect(serviceRequestRepo.create).toHaveBeenCalled();
      expect(result.id).toBe('sr-id');
    });

    it('should throw NotFoundException when service not found', async () => {
      serviceRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.submitServiceRequest(
          { serviceId: 'missing-id', formData: {} } as any,
          mockUser,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when service is inactive', async () => {
      serviceRepo.findOne = jest.fn().mockResolvedValue({
        id: 'service-id',
        requiresApproval: false,
        isActive: false,
      });

      await expect(
        service.submitServiceRequest(
          { serviceId: 'service-id', formData: {} } as any,
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ------------------------------------------------------------------
  // Get Service Requests
  // ------------------------------------------------------------------
  describe('getServiceRequests', () => {
    it('should return service requests for a tenant', async () => {
      const requests = [
        { id: 'sr1', tenantId: 'tenant-id', requesterId: 'user-id' },
        { id: 'sr2', tenantId: 'tenant-id', requesterId: 'user-id' },
      ];
      serviceRequestRepo.findByTenant = jest.fn().mockResolvedValue(requests);

      const result = await service.getServiceRequests(
        { page: 1, limit: 20 } as any,
        mockUser,
      );

      expect(serviceRequestRepo.findByTenant).toHaveBeenCalled();
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Service Request by ID
  // ------------------------------------------------------------------
  describe('getServiceRequest', () => {
    it('should return a service request by ID', async () => {
      const sr = {
        id: 'sr-id',
        requesterId: 'user-id',
        tenantId: 'tenant-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      serviceRequestRepo.findOne = jest.fn().mockResolvedValue(sr);

      const result = await service.getServiceRequest('sr-id', mockUser);

      expect(serviceRequestRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'sr-id' },
        relations: ['service', 'requester'],
      });
      expect(result.id).toBe('sr-id');
    });
  });

  // ------------------------------------------------------------------
  // Approve Service Request
  // ------------------------------------------------------------------
  describe('approveServiceRequest', () => {
    it('should approve a service request', async () => {
      const sr = {
        id: 'sr-id',
        status: 'submitted',
        tenantId: 'tenant-id',
        requesterId: 'user-id',
      };
      const dto = { decision: 'approved', comments: 'Looks good' } as any;
      const approver = {
        id: 'approver-id',
        roles: [{ name: 'manager' }],
      } as any;
      serviceRequestRepo.findOne = jest.fn().mockResolvedValue(sr);
      serviceRequestRepo.save = jest.fn().mockResolvedValue(sr);

      const result = await service.approveServiceRequest(
        'sr-id',
        dto,
        approver,
      );

      expect(serviceRequestRepo.save).toHaveBeenCalled();
      expect(result.success).toBe(true);
      expect(result.decision).toBe('approved');
    });

    it('should throw BadRequestException when request not submitted', async () => {
      const sr = {
        id: 'sr-id',
        status: 'approved',
        tenantId: 'tenant-id',
      };
      serviceRequestRepo.findOne = jest.fn().mockResolvedValue(sr);

      await expect(
        service.approveServiceRequest(
          'sr-id',
          { decision: 'approved' } as any,
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
