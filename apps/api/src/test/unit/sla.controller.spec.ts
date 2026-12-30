/**
 * SLA Controller Unit Tests
 */
import { SLAController } from '../../modules/sla/sla.controller';
import { SLAService } from '../../modules/sla/services/sla.service';
import { User } from '../../modules/auth/entities/user.entity';

describe('SLAController', () => {
  let controller: SLAController;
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
    roles: [{ name: 'admin', key: 'admin' }],
  } as any;

  beforeEach(() => {
    mockService = {
      createPolicy: jest.fn().mockResolvedValue({ id: 'p1' }),
      getPolicies: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getPolicy: jest.fn().mockResolvedValue({ id: 'p1' }),
      updatePolicy: jest.fn().mockResolvedValue({ id: 'p1' }),
      deletePolicy: jest.fn().mockResolvedValue({ success: true }),
      detectBreaches: jest.fn().mockResolvedValue({ breaches: [] }),
      getMetrics: jest.fn().mockResolvedValue({ overallCompliancePercent: 95 }),
    };
    controller = new SLAController(mockService);
  });

  describe('createPolicy', () => {
    it('should create an SLA policy', async () => {
      const dto = {
        name: 'P1 Critical',
        priorityId: 'pri1',
        responseMinutes: 15,
        resolutionMinutes: 240,
      } as any;
      const result = await controller.createPolicy(dto, mockUser);
      expect(mockService.createPolicy).toHaveBeenCalledWith(dto, 'tenant-id');
      expect(result.id).toBe('p1');
    });
  });

  describe('getPolicies', () => {
    it('should list SLA policies', async () => {
      const result = await controller.getPolicies(mockUser);
      expect(mockService.getPolicies).toHaveBeenCalledWith('tenant-id');
      expect(result).toEqual({ data: [], total: 0 });
    });
  });

  describe('detectBreaches', () => {
    it('should detect SLA breaches', async () => {
      const result = await controller.detectBreaches(mockUser);
      expect(mockService.detectBreaches).toHaveBeenCalledWith('tenant-id');
      expect((result as any).breaches).toEqual([]);
    });
  });

  describe('getMetrics', () => {
    it('should get SLA metrics', async () => {
      const result = await controller.getMetrics(mockUser);
      expect(mockService.getMetrics).toHaveBeenCalledWith('tenant-id');
      expect(result.overallCompliancePercent).toBe(95);
    });
  });
});
