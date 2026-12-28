/**
 * Unit tests — CatalogService
 * Tests service CRUD, service requests, approval, fulfillment, dashboard.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { CatalogService } from '../../src/modules/catalog/services/catalog.service';
import { Repository, DataSource } from 'typeorm';
import { Service } from '../../src/modules/catalog/entities/service.entity';
import { ServiceRequest } from '../../src/modules/catalog/entities/service-request.entity';
import { User } from '../../src/modules/auth/entities/user.entity';
import { ServiceRequestStatus } from '../../src/modules/catalog/enums/service-request-status.enum';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';

describe('CatalogService', () => {
  let service: CatalogService;
  let serviceRepo: any;
  let serviceRequestRepo: any;
  let userRepo: Repository<User>;

  const mockUser: User = {
    id: 'user-1',
    tenantId: 'tenant-1',
    email: 'samira@corp.com',
    firstName: 'Samira',
    lastName: 'Patel',
    fullName: 'Samira Patel',
    roles: ['requester'],
    permissions: ['service_requests:create', 'service_requests:read'],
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

  const mockManager: User = {
    ...mockUser,
    id: 'user-manager',
    email: 'manager@corp.com',
    roles: ['manager'],
    permissions: ['service_requests:approve', 'service_requests:read', 'catalog:manage'],
  };

  beforeEach(async () => {
    serviceRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
      getCategories: jest.fn().mockResolvedValue(['Hardware', 'Software']),
    };

    serviceRequestRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      countByStatus: jest.fn().mockResolvedValue({ submitted: 2, approved: 1 }),
    };

    userRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CatalogService,
        { provide: 'ServiceRepository', useValue: serviceRepo },
        { provide: 'ServiceRequestRepository', useValue: serviceRequestRepo },
        { provide: 'UserRepository', useValue: userRepo },
        { provide: DataSource, useValue: { createQueryRunner: jest.fn() } },
      ],
    }).compile();

    service = module.get<CatalogService>(CatalogService);
  });

  describe('createService', () => {
    it('should create a service with auto-generated slug', async () => {
      const dto = {
        name: 'New Laptop Request',
        description: 'Request a new laptop',
        category: 'Hardware',
        fulfillmentGroup: 'Desktop Support',
        requiresApproval: false,
      };

      serviceRepo.create.mockImplementation((input) => input);
      serviceRepo.save.mockResolvedValue({
        id: 'service-1',
        tenantId: 'tenant-1',
        slug: 'new-laptop-request',
        ...dto,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.createService(dto, 'tenant-1');

      expect(result.name).toBe(dto.name);
      expect(result.slug).toBe('new-laptop-request');
    });
  });

  describe('getServices', () => {
    it('should return paginated services for tenant', async () => {
      serviceRepo.findByTenant.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });

      const result = await service.getServices(
        { page: 1, limit: 20 },
        'tenant-1',
      );

      expect(result.meta.total).toBe(0);
    });
  });

  describe('getServiceCategories', () => {
    it('should return distinct categories', async () => {
      const result = await service.getServiceCategories('tenant-1');

      expect(result).toContain('Hardware');
      expect(result).toContain('Software');
    });
  });

  describe('submitServiceRequest', () => {
    it('should create a service request and auto-approve if no approval needed', async () => {
      const service = {
        id: 'service-1',
        name: 'Laptop Request',
        tenantId: 'tenant-1',
        isActive: true,
        requiresApproval: false,
        formSchema: { fields: [] },
      };

      serviceRepo.findOne.mockResolvedValue(service as any);
      serviceRequestRepo.create.mockImplementation((input) => input);
      serviceRequestRepo.save.mockResolvedValue({
        id: 'sr-1',
        tenantId: 'tenant-1',
        serviceId: 'service-1',
        requesterId: mockUser.id,
        formData: { laptopModel: 'MacBook Pro' },
        status: ServiceRequestStatus.APPROVED,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.submitServiceRequest(
        { serviceId: 'service-1', formData: { laptopModel: 'MacBook Pro' } },
        mockUser,
      );

      expect(result.status).toBe(ServiceRequestStatus.APPROVED);
      expect(result.serviceName).toBe('Laptop Request');
    });

    it('should throw NotFoundException for missing service', async () => {
      serviceRepo.findOne.mockResolvedValue(null);

      await expect(
        service.submitServiceRequest(
          { serviceId: 'missing', formData: {} },
          mockUser,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should validate required form fields', async () => {
      const service = {
        id: 'service-1',
        name: 'Laptop Request',
        tenantId: 'tenant-1',
        isActive: true,
        requiresApproval: false,
        formSchema: { fields: [{ name: 'laptopModel', required: true }] },
      };

      serviceRepo.findOne.mockResolvedValue(service as any);

      await expect(
        service.submitServiceRequest(
          { serviceId: 'service-1', formData: {} },
          mockUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('approveServiceRequest', () => {
    it('should approve a submitted service request', async () => {
      const sr = {
        id: 'sr-1',
        status: ServiceRequestStatus.SUBMITTED,
        requesterId: mockUser.id,
      };
      serviceRequestRepo.findOne.mockResolvedValue(sr as any);
      serviceRequestRepo.save.mockResolvedValue({});

      const result = await service.approveServiceRequest(
        'sr-1',
        { decision: ServiceRequestStatus.APPROVED, comments: 'Looks good' },
        mockManager,
      );

      expect(result.success).toBe(true);
      expect(result.decision).toBe(ServiceRequestStatus.APPROVED);
    });

    it('should throw ForbiddenException for non-approver', async () => {
      const sr = {
        id: 'sr-1',
        status: ServiceRequestStatus.SUBMITTED,
      };
      serviceRequestRepo.findOne.mockResolvedValue(sr as any);

      await expect(
        service.approveServiceRequest(
          'sr-1',
          { decision: ServiceRequestStatus.APPROVED },
          mockUser,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('fulfillServiceRequest', () => {
    it('should fulfill an approved service request', async () => {
      const sr = {
        id: 'sr-1',
        status: ServiceRequestStatus.APPROVED,
      };
      serviceRequestRepo.findOne.mockResolvedValue(sr as any);
      serviceRequestRepo.save.mockResolvedValue({});

      const result = await service.fulfillServiceRequest(
        'sr-1',
        { fulfillmentNotes: 'Laptop delivered' },
        mockManager,
      );

      expect(result.success).toBe(true);
    });
  });

  describe('getDashboardStats', () => {
    it('should return request counts by status', async () => {
      serviceRequestRepo.countByStatus.mockResolvedValue({
        submitted: 5,
        approved: 3,
        completed: 10,
      });

      const result = await service.getDashboardStats('tenant-1');

      expect(result.submitted).toBe(5);
      expect(result.approved).toBe(3);
      expect(result.completed).toBe(10);
    });
  });
});
