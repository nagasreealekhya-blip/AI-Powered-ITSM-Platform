/**
 * Analytics Service Unit Tests
 * Covers dashboard metrics, agent performance, SLA compliance, and custom reports.
 */
import { AnalyticsService } from '../../modules/analytics/services/analytics.service';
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
    findByTenantAndDate: jest.fn(
      overrides.findByTenantAndDate ?? jest.fn().mockResolvedValue(null),
    ),
    createQueryBuilder: jest.fn(overrides.createQueryBuilder),
    ...overrides,
  } as any;
}

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let dashboardRepo: any;
  let agentRepo: any;
  let reportRepo: any;
  let ticketRepo: any;
  let userRepo: any;
  let dataSource: any;

  beforeEach(() => {
    jest.clearAllMocks();

    dashboardRepo = mockRepo();
    agentRepo = mockRepo();
    reportRepo = mockRepo();
    ticketRepo = mockRepo();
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

    service = new AnalyticsService(
      dashboardRepo,
      agentRepo,
      reportRepo,
      ticketRepo,
      userRepo,
      dataSource,
    ) as any;
  });

  // ------------------------------------------------------------------
  // Dashboard Metrics
  // ------------------------------------------------------------------
  describe('getDashboardMetrics', () => {
    it('should return dashboard metrics for a tenant', async () => {
      const tenantId = 'tenant-id';
      const metrics = {
        id: 'm1',
        tenantId,
        metricDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        totalTickets: 10,
        openTickets: 5,
        closedTickets: 3,
        resolvedTickets: 2,
        breachedTickets: 0,
        slaCompliancePercent: 100,
        avgResolutionHours: 2.5,
        avgResponseHours: 1,
        ticketVolumeByPriority: {},
        ticketVolumeByCategory: {},
      };
      dashboardRepo.findByTenantAndDate = jest.fn().mockResolvedValue(metrics);

      const result = await service.getDashboardMetrics(tenantId, undefined);

      expect(result.metricDate).toBeDefined();
    });
  });

  // ------------------------------------------------------------------
  // Agent Performance
  // ------------------------------------------------------------------
  describe('getAgentPerformance', () => {
    it('should return agent performance for a tenant', async () => {
      const tenantId = 'tenant-id';
      const performance: any[] = [];
      agentRepo.findByTenantAndDate = jest.fn().mockResolvedValue(performance);
      agentRepo.save = jest.fn().mockResolvedValue(performance);
      agentRepo.create = jest.fn().mockImplementation((d: any) => d);

      const result = await service.getAgentPerformance(tenantId, undefined);

      expect(result).toHaveLength(0);
    });
  });

  // ------------------------------------------------------------------
  // Create Custom Report
  // ------------------------------------------------------------------
  describe('createCustomReport', () => {
    it('should create and return a custom report', async () => {
      const dto = {
        name: 'Weekly Ticket Volume',
        format: 'csv',
        frequency: 'weekly',
        filters: {},
      };
      const author = { id: 'user-id', tenantId: 'tenant-id' };
      const saved = { id: 'report-id', ...dto, authorId: 'user-id', tenantId: 'tenant-id', createdAt: new Date(), updatedAt: new Date() };

      reportRepo.create = jest.fn().mockReturnValue(saved);
      reportRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createCustomReport(dto as any, author as any);

      expect(reportRepo.create).toHaveBeenCalled();
      expect(result.id).toBe('report-id');
    });
  });

  // ------------------------------------------------------------------
  // Get Custom Reports
  // ------------------------------------------------------------------
  describe('getCustomReports', () => {
    it('should return custom reports for a tenant', async () => {
      const tenantId = 'tenant-id';
      const reports = [
        { id: 'r1', name: 'Ticket Volume', tenantId, createdAt: new Date(), updatedAt: new Date() },
        { id: 'r2', name: 'SLA Compliance', tenantId, createdAt: new Date(), updatedAt: new Date() },
      ];
      reportRepo.findByTenant = jest.fn().mockResolvedValue(reports);

      const result = await service.getCustomReports(tenantId);

      expect(result).toHaveLength(2);
    });
  });
});
