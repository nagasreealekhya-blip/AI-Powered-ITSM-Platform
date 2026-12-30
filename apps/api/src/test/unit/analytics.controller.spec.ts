/**
 * Analytics Controller Unit Tests
 * Covers dashboard metrics, compute, agent performance, SLA compliance,
 * ticket trends, custom reports endpoints.
 */
import { AnalyticsController } from '../../modules/analytics/analytics.controller';
import { AnalyticsService } from '../../modules/analytics/services/analytics.service';
import { User } from '../../modules/auth/entities/user.entity';
import { ReportFormat } from '../../modules/analytics/entities/custom-report.entity';

describe('AnalyticsController', () => {
  let controller: AnalyticsController;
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
      getDashboardMetrics: jest.fn().mockResolvedValue({ totalTickets: 10 }),
      computeDashboardMetrics: jest.fn().mockResolvedValue({ computed: true }),
      getAgentPerformance: jest.fn().mockResolvedValue([]),
      getSLACompliance: jest.fn().mockResolvedValue({ overallCompliancePercent: 95 }),
      getTicketTrends: jest.fn().mockResolvedValue([]),
      createCustomReport: jest.fn().mockResolvedValue({ id: 'r1' }),
      getCustomReports: jest.fn().mockResolvedValue([]),
      getCustomReport: jest.fn().mockResolvedValue({ id: 'r1' }),
      deleteCustomReport: jest.fn().mockResolvedValue({ success: true }),
      runCustomReport: jest.fn().mockResolvedValue({ content: 'data' }),
      runScheduledReports: jest.fn().mockResolvedValue({ run: 1, skipped: 0 }),
    };
    controller = new AnalyticsController(mockService);
  });

  describe('getDashboard', () => {
    it('should return dashboard metrics', async () => {
      const result = await controller.getDashboard(mockUser, undefined);
      expect(mockService.getDashboardMetrics).toHaveBeenCalledWith('tenant-id', undefined);
      expect(result).toEqual({ totalTickets: 10 });
    });

    it('should pass date when provided', async () => {
      await controller.getDashboard(mockUser, '2026-01-01');
      expect(mockService.getDashboardMetrics).toHaveBeenCalledWith('tenant-id', expect.any(Date));
    });
  });

  describe('computeDashboard', () => {
    it('should compute dashboard metrics', async () => {
      const result = await controller.computeDashboard({ date: '2026-01-01' }, mockUser);
      expect(mockService.computeDashboardMetrics).toHaveBeenCalled();
      expect((result as any).computed).toBe(true);
    });
  });

  describe('getAgentPerformance', () => {
    it('should return agent performance', async () => {
      const result = await controller.getAgentPerformance(mockUser, undefined);
      expect(mockService.getAgentPerformance).toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });

  describe('getSLACompliance', () => {
    it('should return SLA compliance', async () => {
      const result = await controller.getSLACompliance(mockUser);
      expect(mockService.getSLACompliance).toHaveBeenCalledWith('tenant-id');
      expect(result.overallCompliancePercent).toBe(95);
    });
  });

  describe('getTicketTrends', () => {
    it('should return ticket trends', async () => {
      const result = await controller.getTicketTrends(mockUser, '2026-01-01', '2026-01-31');
      expect(mockService.getTicketTrends).toHaveBeenCalledWith(
        'tenant-id',
        expect.any(Date),
        expect.any(Date)
      );
      expect(result).toEqual([]);
    });
  });

  describe('createReport', () => {
    it('should create a custom report', async () => {
      const dto = {
        name: 'Test',
        format: 'csv',
        frequency: 'weekly',
        filters: {},
        reportType: 'custom',
        recipients: [],
      } as any;
      const result = await controller.createReport(dto, mockUser);
      expect(mockService.createCustomReport).toHaveBeenCalled();
      expect((result as any).id).toBe('r1');
    });
  });

  describe('listReports', () => {
    it('should return custom reports', async () => {
      const result = await controller.listReports(mockUser);
      expect(mockService.getCustomReports).toHaveBeenCalledWith('tenant-id');
      expect(result).toEqual([]);
    });
  });

  describe('getReport', () => {
    it('should return a custom report by ID', async () => {
      const result = await controller.getReport('r1', mockUser);
      expect(mockService.getCustomReport).toHaveBeenCalledWith('r1', 'tenant-id');
      expect(result.id).toBe('r1');
    });
  });

  describe('deleteReport', () => {
    it('should delete a custom report', async () => {
      const result = await controller.deleteReport('r1', mockUser);
      expect(mockService.deleteCustomReport).toHaveBeenCalledWith('r1', 'tenant-id');
      expect(result.success).toBe(true);
    });
  });

  describe('runReport', () => {
    it('should run a custom report', async () => {
      const mockRes = { set: jest.fn().mockReturnThis(), send: jest.fn() } as any;
      await controller.runReport('r1', mockUser, undefined, mockRes);
      expect(mockService.runCustomReport).toHaveBeenCalledWith('r1', 'tenant-id', ReportFormat.CSV);
      expect(mockRes.send).toHaveBeenCalled();
    });
  });

  describe('runScheduledReports', () => {
    it('should run scheduled reports', async () => {
      const result = await controller.runScheduledReports();
      expect(mockService.runScheduledReports).toHaveBeenCalled();
      expect(result.run).toBe(1);
    });
  });
});
