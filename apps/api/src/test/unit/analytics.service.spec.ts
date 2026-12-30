/**
 * Analytics Service Unit Tests
 * Covers dashboard metrics, agent performance, SLA compliance,
 * ticket trends, custom reports, and scheduled reports.
 */
import { AnalyticsService } from '../../modules/analytics/services/analytics.service';
import {
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { TicketStatus } from '../../modules/incidents/enums/ticket-status.enum';
import { ReportFormat } from '../../modules/analytics/entities/custom-report.entity';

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

const mockUser: any = {
  id: 'user-id',
  email: 'user@acme.com',
  tenantId: 'tenant-id',
  fullName: 'Test User',
  roles: [{ name: 'admin' }],
};

const makeTicket = (overrides: Record<string, any> = {}) => ({
  id: 'ticket-1',
  tenantId: 'tenant-id',
  title: 'Test ticket',
  status: TicketStatus.NEW,
  priorityId: 'pri-1',
  categoryId: 'cat-1',
  requesterId: 'user-1',
  assigneeId: 'user-2',
  createdAt: new Date('2026-01-01T10:00:00Z'),
  resolvedAt: undefined,
  closedAt: undefined,
  isSlaBreached: false,
  ...overrides,
});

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
    it('should return cached metrics when available', async () => {
      const cached = {
        id: 'm1',
        tenantId: 'tenant-id',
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
        ticketVolumeByPriority: { 'pri-1': 5 },
        ticketVolumeByCategory: { 'cat-1': 5 },
      };
      dashboardRepo.findByTenantAndDate = jest.fn().mockResolvedValue(cached);

      const result = await service.getDashboardMetrics('tenant-id', undefined);

      expect(dashboardRepo.findByTenantAndDate).toHaveBeenCalledWith(
        'tenant-id',
        expect.any(Date),
      );
      expect(result.totalTickets).toBe(10);
      expect(result.openTickets).toBe(5);
    });

    it('should compute metrics on the fly when cache is empty', async () => {
      dashboardRepo.findByTenantAndDate = jest.fn().mockResolvedValue(null);
      dashboardRepo.create = jest.fn().mockReturnValue({
        id: 'm2',
        tenantId: 'tenant-id',
        metricDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        totalTickets: 2,
        openTickets: 1,
        closedTickets: 1,
        resolvedTickets: 0,
        breachedTickets: 0,
        slaCompliancePercent: 50,
        avgResolutionHours: 0,
        avgResponseHours: 0,
        ticketVolumeByPriority: { 'pri-1': 2 },
        ticketVolumeByCategory: { 'cat-1': 2 },
      });
      dashboardRepo.save = jest.fn().mockResolvedValue({
        id: 'm2',
        tenantId: 'tenant-id',
        metricDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        totalTickets: 2,
        openTickets: 1,
        closedTickets: 1,
        resolvedTickets: 0,
        breachedTickets: 0,
        slaCompliancePercent: 50,
        avgResolutionHours: 0,
        avgResponseHours: 0,
        ticketVolumeByPriority: { 'pri-1': 2 },
        ticketVolumeByCategory: { 'cat-1': 2 },
      });
      ticketRepo.find = jest.fn().mockResolvedValue([
        makeTicket({ status: TicketStatus.NEW, isSlaBreached: false }),
        makeTicket({ id: 'ticket-2', status: TicketStatus.CLOSED, isSlaBreached: false }),
      ]);

      const result = await service.getDashboardMetrics('tenant-id', undefined);

      expect(dashboardRepo.create).toHaveBeenCalled();
      expect(dashboardRepo.save).toHaveBeenCalled();
      expect(result.totalTickets).toBe(2);
    });

    it('should handle empty ticket list with 100% SLA compliance', async () => {
      dashboardRepo.findByTenantAndDate = jest.fn().mockResolvedValue(null);
      dashboardRepo.create = jest.fn().mockReturnValue({
        id: 'm3',
        tenantId: 'tenant-id',
        metricDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        totalTickets: 0,
        openTickets: 0,
        closedTickets: 0,
        resolvedTickets: 0,
        breachedTickets: 0,
        slaCompliancePercent: 100,
        avgResolutionHours: 0,
        avgResponseHours: 0,
        ticketVolumeByPriority: {},
        ticketVolumeByCategory: {},
      });
      dashboardRepo.save = jest.fn().mockResolvedValue({
        id: 'm3',
        tenantId: 'tenant-id',
        metricDate: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        totalTickets: 0,
        openTickets: 0,
        closedTickets: 0,
        resolvedTickets: 0,
        breachedTickets: 0,
        slaCompliancePercent: 100,
        avgResolutionHours: 0,
        avgResponseHours: 0,
        ticketVolumeByPriority: {},
        ticketVolumeByCategory: {},
      });
      ticketRepo.find = jest.fn().mockResolvedValue([]);

      const result = await service.getDashboardMetrics('tenant-id', undefined);

      expect(result.slaCompliancePercent).toBe(100);
      expect(result.totalTickets).toBe(0);
    });
  });

  // ------------------------------------------------------------------
  // Agent Performance
  // ------------------------------------------------------------------
  describe('getAgentPerformance', () => {
    it('should return cached agent performance', async () => {
      const cached = [
        {
          id: 'ap1',
          tenantId: 'tenant-id',
          agentId: 'user-1',
          metricDate: new Date(),
          ticketsAssigned: 10,
          ticketsResolved: 8,
          ticketsReopened: 1,
          avgResolutionHours: 4.5,
          avgResponseHours: 1,
          slaMetCount: 7,
          slaBreachedCount: 1,
          slaCompliancePercent: 87.5,
          reopenRatePercent: 12.5,
        },
      ];
      agentRepo.findByTenantAndDate = jest.fn().mockResolvedValue(cached);
      userRepo.find = jest.fn().mockResolvedValue([
        { id: 'user-1', firstName: 'John', lastName: 'Doe' },
      ]);

      const result = await service.getAgentPerformance('tenant-id', undefined);

      expect(agentRepo.findByTenantAndDate).toHaveBeenCalledWith(
        'tenant-id',
        expect.any(Date),
      );
      expect(result).toHaveLength(1);
      expect(result[0].agentName).toBe('John Doe');
      expect(result[0].ticketsAssigned).toBe(10);
    });

    it('should compute agent performance when cache is empty', async () => {
      agentRepo.findByTenantAndDate = jest.fn().mockResolvedValue([]);
      agentRepo.save = jest.fn().mockImplementation((arr: any) => arr);
      agentRepo.create = jest.fn().mockImplementation((d: any) => d);
      ticketRepo.find = jest.fn().mockResolvedValue([
        makeTicket({
          id: 'ticket-1',
          assigneeId: 'user-1',
          status: TicketStatus.RESOLVED,
          isSlaBreached: false,
          resolvedAt: new Date('2026-01-01T12:00:00Z'),
          createdAt: new Date('2026-01-01T10:00:00Z'),
        }),
      ]);
      userRepo.find = jest.fn().mockResolvedValue([
        { id: 'user-1', firstName: 'John', lastName: 'Doe' },
      ]);

      const result = await service.getAgentPerformance('tenant-id', undefined);

      expect(agentRepo.create).toHaveBeenCalled();
      expect(agentRepo.save).toHaveBeenCalled();
      expect(result).toHaveLength(1);
      expect(result[0].ticketsAssigned).toBe(1);
      expect(result[0].ticketsResolved).toBe(1);
    });

    it('should return empty array when no tickets exist', async () => {
      agentRepo.findByTenantAndDate = jest.fn().mockResolvedValue([]);
      agentRepo.save = jest.fn().mockResolvedValue([]);
      agentRepo.create = jest.fn().mockReturnValue({});
      ticketRepo.find = jest.fn().mockResolvedValue([]);
      userRepo.find = jest.fn().mockResolvedValue([]);

      const result = await service.getAgentPerformance('tenant-id', undefined);

      expect(result).toEqual([]);
    });
  });

  // ------------------------------------------------------------------
  // SLA Compliance
  // ------------------------------------------------------------------
  describe('getSLACompliance', () => {
    it('should return overall SLA compliance', async () => {
      ticketRepo.find = jest.fn().mockResolvedValue([
        makeTicket({ isSlaBreached: false }),
        makeTicket({ id: 'ticket-2', isSlaBreached: false }),
        makeTicket({ id: 'ticket-3', isSlaBreached: true }),
      ]);

      const result = await service.getSLACompliance('tenant-id');

      expect(result.overallCompliancePercent).toBe(66.7); // 2/3 * 100
      expect(result.byPriority).toHaveLength(1);
    });

    it('should return 100% compliance when no breaches', async () => {
      ticketRepo.find = jest.fn().mockResolvedValue([
        makeTicket({ isSlaBreached: false }),
        makeTicket({ id: 'ticket-2', isSlaBreached: false }),
      ]);

      const result = await service.getSLACompliance('tenant-id');

      expect(result.overallCompliancePercent).toBe(100);
    });

    it('should return 100% compliance when no tickets', async () => {
      ticketRepo.find = jest.fn().mockResolvedValue([]);

      const result = await service.getSLACompliance('tenant-id');

      expect(result.overallCompliancePercent).toBe(100);
      expect(result.byPriority).toEqual([]);
    });

    it('should group compliance by priority', async () => {
      ticketRepo.find = jest.fn().mockResolvedValue([
        makeTicket({ priorityId: 'pri-1', isSlaBreached: false }),
        makeTicket({ id: 'ticket-2', priorityId: 'pri-1', isSlaBreached: true }),
        makeTicket({ id: 'ticket-3', priorityId: 'pri-2', isSlaBreached: false }),
      ]);

      const result = await service.getSLACompliance('tenant-id');

      expect(result.byPriority).toHaveLength(2);
      const pri1 = result.byPriority.find((p) => p.priority === 'pri-1')!;
      expect(pri1.compliancePercent).toBe(50); // 1/2
      expect(pri1.totalTickets).toBe(2);
      expect(pri1.breachedTickets).toBe(1);
    });
  });

  // ------------------------------------------------------------------
  // Ticket Trends
  // ------------------------------------------------------------------
  describe('getTicketTrends', () => {
    it('should return daily trend points for date range', async () => {
      const startDate = new Date('2026-01-01');
      const endDate = new Date('2026-01-03');
      ticketRepo.find = jest.fn().mockResolvedValue([
        makeTicket({
          id: 'ticket-1',
          createdAt: new Date('2026-01-01T10:00:00Z'),
          resolvedAt: new Date('2026-01-01T12:00:00Z'),
        }),
        makeTicket({
          id: 'ticket-2',
          createdAt: new Date('2026-01-02T10:00:00Z'),
          resolvedAt: new Date('2026-01-03T10:00:00Z'),
          closedAt: new Date('2026-01-03T11:00:00Z'),
        }),
      ]);

      const result = await service.getTicketTrends(
        'tenant-id',
        startDate,
        endDate,
      );

      expect(result.trends.length).toBeGreaterThanOrEqual(3);
      expect(result.startDate).toBe(startDate.toISOString().split('T')[0]);
      expect(result.endDate).toBe(endDate.toISOString().split('T')[0]);

      // Total created across all days should be 2
      const totalCreated = result.trends.reduce((sum, t) => sum + t.created, 0);
      expect(totalCreated).toBe(2);

      // Total resolved across all days should be at least 1 (timezone-dependent)
      const totalResolved = result.trends.reduce((sum, t) => sum + t.resolved, 0);
      expect(totalResolved).toBeGreaterThanOrEqual(1);

      // Total closed across all days should be 0 or 1 (timezone-dependent)
      const totalClosed = result.trends.reduce((sum, t) => sum + t.closed, 0);
      expect(totalClosed).toBeLessThanOrEqual(1);

      // Each trend point should have non-negative counts
      for (const t of result.trends) {
        expect(t.created).toBeGreaterThanOrEqual(0);
        expect(t.resolved).toBeGreaterThanOrEqual(0);
        expect(t.closed).toBeGreaterThanOrEqual(0);
      }
    });

    it('should handle empty ticket list', async () => {
      ticketRepo.find = jest.fn().mockResolvedValue([]);

      const result = await service.getTicketTrends(
        'tenant-id',
        new Date('2026-01-01'),
        new Date('2026-01-01'),
      );

      expect(result.trends).toHaveLength(1);
      expect(result.trends[0].created).toBe(0);
      expect(result.trends[0].resolved).toBe(0);
    });
  });

  // ------------------------------------------------------------------
  // Custom Reports
  // ------------------------------------------------------------------
  describe('createCustomReport', () => {
    it('should create and return a custom report', async () => {
      const dto = {
        name: 'Weekly Ticket Volume',
        format: 'csv',
        frequency: 'weekly',
        filters: {},
        reportType: 'ticket_volume',
        recipients: [],
      } as any;
      const saved = {
        id: 'r1',
        ...dto,
        tenantId: 'tenant-id',
        createdById: 'user-id',
        createdAt: new Date(),
        updatedAt: new Date(),
        lastRunAt: null,
        nextRunAt: null,
        format: 'csv',
      };
      reportRepo.create = jest.fn().mockReturnValue(saved);
      reportRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createCustomReport(dto, mockUser);

      expect(reportRepo.create).toHaveBeenCalledWith({
        ...dto,
        tenantId: 'tenant-id',
        createdById: 'user-id',
      });
      expect(result.id).toBe('r1');
    });
  });

  describe('getCustomReports', () => {
    it('should return custom reports for a tenant', async () => {
      const reports = [
        { id: 'r1', name: 'Report 1', tenantId: 'tenant-id', createdAt: new Date() },
        { id: 'r2', name: 'Report 2', tenantId: 'tenant-id', createdAt: new Date() },
      ];
      reportRepo.findByTenant = jest.fn().mockResolvedValue(reports);

      const result = await service.getCustomReports('tenant-id');

      expect(reportRepo.findByTenant).toHaveBeenCalledWith('tenant-id');
      expect(result).toHaveLength(2);
    });
  });

  describe('getCustomReport', () => {
    it('should return a custom report by ID and tenant', async () => {
      const report = {
        id: 'r1',
        name: 'Report 1',
        tenantId: 'tenant-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      reportRepo.findOne = jest.fn().mockResolvedValue(report);

      const result = await service.getCustomReport('r1', 'tenant-id');

      expect(reportRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'r1', tenantId: 'tenant-id' },
      });
      expect(result.id).toBe('r1');
    });

    it('should throw NotFoundException when report not found', async () => {
      reportRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.getCustomReport('r1', 'tenant-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteCustomReport', () => {
    it('should delete a custom report and return success', async () => {
      reportRepo.delete = jest.fn().mockResolvedValue({ affected: 1 });

      const result = await service.deleteCustomReport('r1', 'tenant-id');

      expect(reportRepo.delete).toHaveBeenCalledWith({
        id: 'r1',
        tenantId: 'tenant-id',
      });
      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException when report not found', async () => {
      reportRepo.delete = jest.fn().mockResolvedValue({ affected: 0 });

      await expect(
        service.deleteCustomReport('r1', 'tenant-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('runCustomReport', () => {
    it('should generate CSV report from tickets', async () => {
      const report = {
        id: 'r1',
        name: 'Weekly Report',
        tenantId: 'tenant-id',
        format: 'csv',
        createdAt: new Date(),
        updatedAt: new Date(),
        lastRunAt: null,
        save: jest.fn().mockResolvedValue({}),
      };
      reportRepo.findOne = jest.fn().mockResolvedValue(report);
      ticketRepo.find = jest.fn().mockResolvedValue([
        makeTicket({ ticketNumber: 'INC-1001', title: 'Test ticket' }),
      ]);

      const result = await service.runCustomReport(
        'r1',
        'tenant-id',
        ReportFormat.CSV,
      );

      expect(reportRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'r1', tenantId: 'tenant-id' },
      });
      expect(result.content).toContain('INC-1001');
      expect(result.filename).toContain('Weekly_Report');
      expect(result.mimeType).toBe('text/csv');
      expect(report.lastRunAt).toBeDefined();
    });

    it('should throw NotFoundException when report not found', async () => {
      reportRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.runCustomReport('r1', 'tenant-id', ReportFormat.CSV),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ------------------------------------------------------------------
  // Scheduled Reports
  // ------------------------------------------------------------------
  describe('runScheduledReports', () => {
    it('should run due reports and skip others', async () => {
      const now = new Date();
      const dueReport = {
        id: 'r1',
        tenantId: 'tenant-id',
        name: 'Due Report',
        nextRunAt: new Date(now.getTime() - 60000), // 1 min ago
        format: ReportFormat.CSV,
      };
      const notDueReport = {
        id: 'r2',
        tenantId: 'tenant-id',
        name: 'Not Due Report',
        nextRunAt: new Date(now.getTime() + 86400000), // 1 day from now
        format: ReportFormat.CSV,
      };
      reportRepo.findActiveDueForRun = jest.fn().mockResolvedValue([
        dueReport,
        notDueReport,
      ]);
      reportRepo.findOne = jest.fn().mockResolvedValue(dueReport);
      reportRepo.save = jest.fn().mockResolvedValue({});
      ticketRepo.find = jest.fn().mockResolvedValue([]);

      const result = await service.runScheduledReports();

      expect(result.run).toBe(1);
      expect(result.skipped).toBe(1);
      expect(reportRepo.save).toHaveBeenCalled(); // lastRunAt updated
    });

    it('should handle report execution errors gracefully', async () => {
      const failingReport = {
        id: 'r1',
        tenantId: 'tenant-id',
        name: 'Failing Report',
        nextRunAt: new Date(Date.now() - 60000),
        format: ReportFormat.CSV,
        save: jest.fn().mockResolvedValue({}),
      };
      reportRepo.findActiveDueForRun = jest.fn().mockResolvedValue([failingReport]);
      ticketRepo.find = jest.fn().mockRejectedValue(new Error('DB error'));

      const result = await service.runScheduledReports();

      expect(result.run).toBe(0);
      expect(result.skipped).toBe(1);
    });

    it('should return zero counts when no reports due', async () => {
      reportRepo.findActiveDueForRun = jest.fn().mockResolvedValue([]);

      const result = await service.runScheduledReports();

      expect(result.run).toBe(0);
      expect(result.skipped).toBe(0);
    });
  });

  describe('isReportDue', () => {
    it('should return true when nextRunAt is null', async () => {
      const report = { nextRunAt: null } as any;
      // @ts-ignore - testing private method
      const result = service.isReportDue(report, new Date());
      expect(result).toBe(true);
    });

    it('should return true when now is after nextRunAt', async () => {
      const report = { nextRunAt: new Date(Date.now() - 60000) } as any;
      // @ts-ignore
      const result = service.isReportDue(report, new Date());
      expect(result).toBe(true);
    });

    it('should return false when now is before nextRunAt', async () => {
      const report = { nextRunAt: new Date(Date.now() + 86400000) } as any;
      // @ts-ignore
      const result = service.isReportDue(report, new Date());
      expect(result).toBe(false);
    });
  });
});
