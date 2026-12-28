/**
 * Unit tests — AnalyticsService
 * Tests dashboard metrics, agent performance, SLA compliance, trends, custom reports.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsService } from '../../src/modules/analytics/services/analytics.service';
import { Repository, DataSource } from 'typeorm';
import { DashboardMetrics } from '../../src/modules/analytics/entities/dashboard-metrics.entity';
import { AgentPerformance } from '../../src/modules/analytics/entities/agent-performance.entity';
import { CustomReport } from '../../src/modules/analytics/entities/custom-report.entity';
import { Ticket } from '../../src/modules/incidents/entities/ticket.entity';
import { User } from '../../src/modules/auth/entities/user.entity';
import { TicketStatus } from '../../src/modules/incidents/enums/ticket-status.enum';
import { NotFoundException } from '@nestjs/common';

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let dashboardRepo: any;
  let agentRepo: any;
  let reportRepo: any;
  let ticketRepo: Repository<Ticket>;

  const mockUser: User = {
    id: 'user-1',
    tenantId: 'tenant-1',
    email: 'manager@corp.com',
    firstName: 'Maya',
    lastName: 'Chen',
    fullName: 'Maya Chen',
    roles: ['manager'],
    permissions: ['analytics:read', 'analytics:manage'],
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

  beforeEach(async () => {
    dashboardRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
    };
    agentRepo = {
      find: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
    };
    reportRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
    };
    ticketRepo = { find: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: 'DashboardMetricsRepository', useValue: dashboardRepo },
        { provide: 'AgentPerformanceRepository', useValue: agentRepo },
        { provide: 'CustomReportRepository', useValue: reportRepo },
        { provide: 'TicketRepository', useValue: ticketRepo },
        { provide: 'UserRepository', useValue: { find: jest.fn() } },
        { provide: DataSource, useValue: {} },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
  });

  describe('getDashboardMetrics', () => {
    it('should return existing metrics if found', async () => {
      const existing = {
        id: 'm1',
        tenantId: 'tenant-1',
        metricDate: new Date(),
        totalTickets: 100,
        openTickets: 20,
        closedTickets: 60,
        resolvedTickets: 50,
        breachedTickets: 5,
        slaCompliancePercent: 95.0,
        avgResolutionHours: 12.5,
        avgResponseHours: 2.0,
        ticketVolumeByPriority: { 'P1': 10 },
        ticketVolumeByCategory: { 'Email': 30 },
        createdAt: new Date(),
      };
      dashboardRepo.findOne.mockResolvedValue(existing as any);

      const result = await service.getDashboardMetrics('tenant-1');

      expect(result.totalTickets).toBe(100);
      expect(result.openTickets).toBe(20);
    });

    it('should compute metrics when none exist', async () => {
      dashboardRepo.findOne.mockResolvedValue(null);
      dashboardRepo.create.mockImplementation((input) => input);
      dashboardRepo.save.mockResolvedValue({
        id: 'm1',
        tenantId: 'tenant-1',
        metricDate: new Date(),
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
        createdAt: new Date(),
      } as any);

      ticketRepo.find.mockResolvedValue([]);

      const result = await service.getDashboardMetrics('tenant-1');

      expect(result.totalTickets).toBe(0);
      expect(result.slaCompliancePercent).toBe(100);
    });
  });

  describe('getAgentPerformance', () => {
    it('should return agent performance list', async () => {
      agentRepo.find.mockResolvedValue([
        {
          agentId: 'agent-1',
          ticketsAssigned: 10,
          ticketsResolved: 8,
          ticketsReopened: 1,
          avgResolutionHours: 10.5,
          avgResponseHours: 2.0,
          slaMetCount: 8,
          slaBreachedCount: 0,
          slaCompliancePercent: 100,
          reopenRatePercent: 12.5,
        },
      ]);

      const result = await service.getAgentPerformance('tenant-1');

      expect(result.length).toBe(1);
      expect(result[0].agentId).toBe('agent-1');
    });
  });

  describe('getSLACompliance', () => {
    it('should return SLA compliance metrics', async () => {
      ticketRepo.find.mockResolvedValue([
        { id: 't1', isSlaBreached: false, resolvedAt: new Date(), createdAt: new Date() },
        { id: 't2', isSlaBreached: true, resolvedAt: new Date(), createdAt: new Date() },
      ]);

      const result = await service.getSLACompliance('tenant-1');

      expect(result.overallCompliancePercent).toBe(50);
      expect(result.totalTickets).toBe(2);
      expect(result.breachedTickets).toBe(1);
    });

    it('should return 100% compliance when no tickets', async () => {
      ticketRepo.find.mockResolvedValue([]);

      const result = await service.getSLACompliance('tenant-1');

      expect(result.overallCompliancePercent).toBe(100);
    });
  });

  describe('getTicketTrends', () => {
    it('should return trend points for date range', async () => {
      const start = new Date('2026-12-20');
      const end = new Date('2026-12-27');
      ticketRepo.find.mockResolvedValue([
        {
          id: 't1',
          createdAt: new Date('2026-12-21T10:00:00Z'),
          resolvedAt: new Date('2026-12-21T14:00:00Z'),
          closedAt: null,
        },
      ]);

      const result = await service.getTicketTrends('tenant-1', start, end);

      expect(result.trends.length).toBeGreaterThan(0);
      const dec21 = result.trends.find((t) => t.date === '2026-12-21');
      expect(dec21?.created).toBe(1);
      expect(dec21?.resolved).toBe(1);
    });
  });

  describe('createCustomReport', () => {
    it('should create a custom report', async () => {
      reportRepo.create.mockImplementation((input) => input);
      reportRepo.save.mockResolvedValue({
        id: 'r1',
        tenantId: 'tenant-1',
        name: 'Weekly Report',
        description: null,
        reportType: 'tickets',
        filters: {},
        format: 'csv',
        frequency: 'weekly',
        recipients: ['manager@corp.com'],
        isActive: true,
        lastRunAt: null,
        nextRunAt: null,
        createdById: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const result = await service.createCustomReport(
        {
          name: 'Weekly Report',
          reportType: 'tickets',
          filters: {},
          format: 'csv',
          frequency: 'weekly',
          recipients: ['manager@corp.com'],
        },
        mockUser,
      );

      expect(result.name).toBe('Weekly Report');
      expect(result.reportType).toBe('tickets');
    });
  });

  describe('getCustomReports', () => {
    it('should return list of reports', async () => {
      reportRepo.find.mockResolvedValue([]);

      const result = await service.getCustomReports('tenant-1');

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(0);
    });
  });

  describe('deleteCustomReport', () => {
    it('should delete a report', async () => {
      reportRepo.delete.mockResolvedValue({ affected: 1 });

      const result = await service.deleteCustomReport('r1', 'tenant-1');

      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException for missing report', async () => {
      reportRepo.delete.mockResolvedValue({ affected: 0 });

      await expect(
        service.deleteCustomReport('missing', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('runScheduledReports', () => {
    it('should run scheduled reports', async () => {
      reportRepo.find.mockResolvedValue([]);
      const result = await service.runScheduledReports();
      expect(result.run).toBe(0);
      expect(result.skipped).toBe(0);
    });
  });
});
