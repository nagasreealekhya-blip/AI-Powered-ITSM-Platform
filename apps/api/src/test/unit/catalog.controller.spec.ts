/**
 * Catalog Controller Unit Tests
 */
import { CatalogController } from '../../modules/catalog/catalog.controller';
import { CatalogService } from '../../modules/catalog/services/catalog.service';
import { User } from '../../modules/auth/entities/user.entity';

describe('CatalogController', () => {
  let controller: CatalogController;
  let mockService: any;

  const mockUser: User = {
    id: 'user-id',
    email: 'user@acme.com',
    tenantId: 'tenant-id',
    fullName: 'Test User',
    passwordHash: '',
    isActive: true,
    mfaEnabled: false,
    failedLoginAttempts: 0,
    lockedUntil: null,
    roles: [{ name: 'requester', key: 'requester' }],
  } as any;

  beforeEach(() => {
    mockService = {
      createService: jest.fn().mockResolvedValue({ id: 's1' }),
      getServices: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getService: jest.fn().mockResolvedValue({ id: 's1' }),
      updateService: jest.fn().mockResolvedValue({ id: 's1' }),
      deleteService: jest.fn().mockResolvedValue({ success: true }),
      getServiceCategories: jest.fn().mockResolvedValue([]),
      submitServiceRequest: jest.fn().mockResolvedValue({ id: 'sr1' }),
      getServiceRequests: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getServiceRequest: jest.fn().mockResolvedValue({ id: 'sr1' }),
      approveServiceRequest: jest.fn().mockResolvedValue({ success: true, decision: 'approved' }),
    };
    controller = new CatalogController(mockService);
  });

  describe('createService', () => {
    it('should create a service', async () => {
      const dto = { name: 'Laptop', category: 'Hardware' } as any;
      const result = await controller.createService(dto, mockUser);
      expect(mockService.createService).toHaveBeenCalledWith(dto, 'tenant-id');
      expect(result.id).toBe('s1');
    });
  });

  describe('getServices', () => {
    it('should list services', async () => {
      const result = await controller.getServices({} as any, mockUser);
      expect(mockService.getServices).toHaveBeenCalled();
      expect(result).toEqual({ data: [], total: 0 });
    });
  });

  describe('getService', () => {
    it('should get service by ID', async () => {
      const result = await controller.getService('s1', mockUser);
      expect(mockService.getService).toHaveBeenCalledWith('s1', 'tenant-id');
      expect(result.id).toBe('s1');
    });
  });

  describe('submitServiceRequest', () => {
    it('should submit a service request', async () => {
      const dto = { serviceId: 's1', formData: {} };
      const result = await controller.submitServiceRequest(dto, mockUser);
      expect(mockService.submitServiceRequest).toHaveBeenCalledWith(dto, mockUser);
      expect(result.id).toBe('sr1');
    });
  });

  describe('approveServiceRequest', () => {
    it('should approve a service request', async () => {
      const dto = { decision: 'approved', comments: 'OK' } as any;
      const result = await controller.approveServiceRequest('sr1', dto, mockUser);
      expect(mockService.approveServiceRequest).toHaveBeenCalledWith('sr1', dto, mockUser);
      expect(result.decision).toBe('approved');
    });
  });
});
