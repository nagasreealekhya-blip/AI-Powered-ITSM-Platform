/**
 * AnalyticsService — analytics and reporting business logic.
 * Handles dashboard metrics, agent performance, SLA compliance,
 * ticket trends, custom reports with CSV export, and scheduled reports.
 */
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import { DashboardMetrics } from '../entities/dashboard-metrics.entity';
import { AgentPerformance } from '../entities/agent-performance.entity';
import { CustomReport, ReportFormat } from '../entities/custom-report.entity';
import { DashboardMetricsRepository } from '../repositories/dashboard-metrics.repository';
import { AgentPerformanceRepository } from '../repositories/agent-performance.repository';
import { CustomReportRepository } from '../repositories/custom-report.repository';
import { Ticket } from '../incidents/entities/ticket.entity';
import { User } from '../auth/entities/user.entity';
import { TicketStatus } from '../incidents/enums/ticket-status.enum';
import { DashboardMetricsDto, TicketVolumeByPriorityDto, TicketVolumeByCategoryDto } from '../dto/dashboard-metrics.dto';
import { AgentPerformanceDto } from '../dto/agent-performance.dto';
import { SLAComplianceDto, SLAComplianceByPriorityDto, SLAComplianceByCategoryDto } from '../dto/sla-compliance.dto';
import { TicketTrendsDto, TicketTrendPointDto } from '../dto/ticket-trends.dto';
import { CustomReportResponseDto, CreateCustomReportDto } from '../dto/custom-report.dto';
import * as csv from 'csv-stringify/sync';

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectRepository(DashboardMetrics)
    private readonly dashboardRepo: DashboardMetricsRepository,
    @InjectRepository(AgentPerformance)
    private readonly agentRepo: AgentPerformanceRepository,
    @InjectRepository(CustomReport)
    private readonly reportRepo: CustomReportRepository,
    @InjectRepository(Ticket)
    private readonly ticketRepo: Repository<Ticket>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  // ------------------------------------------------------------------
  // Dashboard Metrics
  // ------------------------------------------------------------------
  async getDashboardMetrics(
    tenantId: string,
    date?: Date,
  ): Promise<DashboardMetricsDto> {
    const targetDate = date || new Date();
    targetDate.setHours(0, 0, 0, 0);

    let metrics = await this.dashboardRepo.findByTenantAndDate(
      tenantId,
      targetDate,
    );

    if (!metrics) {
      // Compute on the fly
      metrics = await this.computeDashboardMetrics(tenantId, targetDate);
    }

    return this.mapDashboardMetricsToDto(metrics);
  }

  async computeDashboardMetrics(
    tenantId: string,
    date: Date,
  ): Promise<DashboardMetrics> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const tickets = await this.ticketRepo.find({
      where: { tenantId, deletedAt: null },
    });

    const totalTickets = tickets.length;
    const openTickets = tickets.filter(
      (t) =>
        t.status === TicketStatus.NEW ||
        t.status === TicketStatus.ASSIGNED ||
        t.status === TicketStatus.IN_PROGRESS ||
        t.status === TicketStatus.PENDING_USER,
    ).length;
    const closedTickets = tickets.filter(
      (t) => t.status === TicketStatus.CLOSED,
    ).length;
    const resolvedTickets = tickets.filter(
      (t) => t.status === TicketStatus.RESOLVED,
    ).length;
    const breachedTickets = tickets.filter((t) => t.isSlaBreached).length;

    const slaCompliancePercent =
      totalTickets > 0
        ? Math.round(((totalTickets - breachedTickets) / totalTickets) * 1000) /
          10
        : 100;

    const resolvedWithDates = tickets.filter(
      (t) => t.resolvedAt && t.createdAt,
    );
    const avgResolutionHours =
      resolvedWithDates.length > 0
        ? resolvedWithDates.reduce(
            (sum, t) =>
              sum +
              (t.resolvedAt!.getTime() - t.createdAt.getTime()) /
                (1000 * 60 * 60),
            0,
          ) / resolvedWithDates.length
        : 0;

    const ticketVolumeByPriority: Record<string, number> = {};
    const ticketVolumeByCategory: Record<string, number> = {};

    for (const ticket of tickets) {
      // We'd need to join priority/category for names; using placeholder
      ticketVolumeByPriority[ticket.priorityId ?? 'unknown'] =
        (ticketVolumeByPriority[ticket.priorityId ?? 'unknown'] || 0) + 1;
      ticketVolumeByCategory[ticket.categoryId ?? 'unknown'] =
        (ticketVolumeByCategory[ticket.categoryId ?? 'unknown'] || 0) + 1;
    }

    const metrics = this.dashboardRepo.create({
      tenantId,
      metricDate: targetDate,
      totalTickets,
      openTickets,
      closedTickets,
      resolvedTickets,
      breachedTickets,
      slaCompliancePercent,
      avgResolutionHours: Math.round(avgResolutionHours * 10) / 10,
      avgResponseHours: 0, // would compute from first response times
      ticketVolumeByPriority,
      ticketVolumeByCategory,
    });

    return this.dashboardRepo.save(metrics);
  }

  // ------------------------------------------------------------------
  // Agent Performance
  // ------------------------------------------------------------------
  async getAgentPerformance(
    tenantId: string,
    date?: Date,
  ): Promise<AgentPerformanceDto[]> {
    const targetDate = date || new Date();
    targetDate.setHours(0, 0, 0, 0);

    let performances = await this.agentRepo.findByTenantAndDate(
      tenantId,
      targetDate,
    );

    if (!performances || performances.length === 0) {
      // Compute on the fly
      performances = await this.computeAgentPerformance(tenantId, targetDate);
    }

    // Enrich with agent names
    const agentIds = performances.map((p) => p.agentId);
    const agents = await this.userRepo.find({
      where: { id: In(agentIds) },
    });
    const agentMap = new Map(
      agents.map((a) => [a.id, `${a.firstName} ${a.lastName}`]),
    );

    return performances.map((p) => ({
      agentId: p.agentId,
      agentName: agentMap.get(p.agentId) ?? 'Unknown',
      ticketsAssigned: p.ticketsAssigned,
      ticketsResolved: p.ticketsResolved,
      ticketsReopened: p.ticketsReopened,
      avgResolutionHours: p.avgResolutionHours,
      avgResponseHours: p.avgResponseHours,
      slaMetCount: p.slaMetCount,
      slaBreachedCount: p.slaBreachedCount,
      slaCompliancePercent: p.slaCompliancePercent,
      reopenRatePercent: p.reopenRatePercent,
    }));
  }

  async computeAgentPerformance(
    tenantId: string,
    date: Date,
  ): Promise<AgentPerformance[]> {
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const tickets = await this.ticketRepo.find({
      where: { tenantId, deletedAt: null },
    });

    // Group by assignee
    const byAssignee = new Map<string, any>();
    for (const ticket of tickets) {
      if (!ticket.assigneeId) continue;
      if (!byAssignee.has(ticket.assigneeId)) {
        byAssignee.set(ticket.assigneeId, {
          agentId: ticket.assigneeId,
          ticketsAssigned: 0,
          ticketsResolved: 0,
          ticketsReopened: 0,
          totalResolutionHours: 0,
          totalResponseHours: 0,
          slaMet: 0,
          slaBreached: 0,
        });
      }
      const stats = byAssignee.get(ticket.assigneeId);
      stats.ticketsAssigned++;
      if (ticket.status === TicketStatus.RESOLVED) {
        stats.ticketsResolved++;
      }
      if (ticket.status === TicketStatus.REOPENED) {
        stats.ticketsReopened++;
      }
      if (ticket.isSlaBreached) {
        stats.slaBreached++;
      } else {
        stats.slaMet++;
      }
      if (ticket.resolvedAt && ticket.createdAt) {
        stats.totalResolutionHours +=
          (ticket.resolvedAt.getTime() - ticket.createdAt.getTime()) /
          (1000 * 60 * 60);
      }
    }

    const performances: AgentPerformance[] = [];
    for (const [agentId, stats] of byAssignee) {
      const slaCompliancePercent =
        stats.ticketsAssigned > 0
          ? Math.round((stats.slaMet / stats.ticketsAssigned) * 1000) / 10
          : 100;
      const reopenRatePercent =
        stats.ticketsResolved > 0
          ? Math.round((stats.ticketsReopened / stats.ticketsResolved) * 1000) /
            10
          : 0;

      const performance = this.agentRepo.create({
        tenantId,
        agentId,
        metricDate: targetDate,
        ticketsAssigned: stats.ticketsAssigned,
        ticketsResolved: stats.ticketsResolved,
        ticketsReopened: stats.ticketsReopened,
        avgResolutionHours:
          stats.ticketsResolved > 0
            ? Math.round((stats.totalResolutionHours / stats.ticketsResolved) * 10) /
              10
            : 0,
        avgResponseHours: 0,
        slaMetCount: stats.slaMet,
        slaBreachedCount: stats.slaBreached,
        slaCompliancePercent,
        reopenRatePercent,
      });
      performances.push(performance);
    }

    return this.agentRepo.save(performances);
  }

  // ------------------------------------------------------------------
  // SLA Compliance
  // ------------------------------------------------------------------
  async getSLACompliance(
    tenantId: string,
  ): Promise<SLAComplianceDto> {
    const tickets = await this.ticketRepo.find({
      where: { tenantId, deletedAt: null },
    });

    const totalTickets = tickets.length;
    const breachedTickets = tickets.filter((t) => t.isSlaBreached).length;
    const overallCompliancePercent =
      totalTickets > 0
        ? Math.round(((totalTickets - breachedTickets) / totalTickets) * 1000) /
          10
        : 100;

    // Group by priority (using priorityId as placeholder since we don't have join)
    const byPriorityMap = new Map<string, any>();
    for (const ticket of tickets) {
      const key = ticket.priorityId ?? 'unknown';
      if (!byPriorityMap.has(key)) {
        byPriorityMap.set(key, {
          priority: key,
          totalTickets: 0,
          breachedTickets: 0,
          totalResolutionHours: 0,
        });
      }
      const entry = byPriorityMap.get(key);
      entry.totalTickets++;
      if (ticket.isSlaBreached) entry.breachedTickets++;
      if (ticket.resolvedAt && ticket.createdAt) {
        entry.totalResolutionHours +=
          (ticket.resolvedAt.getTime() - ticket.createdAt.getTime()) /
          (1000 * 60 * 60);
      }
    }

    const byPriority: SLAComplianceByPriorityDto[] = [];
    for (const [, entry] of byPriorityMap) {
      byPriority.push({
        priority: entry.priority,
        compliancePercent:
          entry.totalTickets > 0
            ? Math.round(
                ((entry.totalTickets - entry.breachedTickets) /
                  entry.totalTickets) *
                  1000,
              ) / 10
            : 100,
        totalTickets: entry.totalTickets,
        breachedTickets: entry.breachedTickets,
        avgResolutionHours:
          entry.totalTickets > 0
            ? Math.round((entry.totalResolutionHours / entry.totalTickets) * 10) /
              10
            : 0,
      });
    }

    // Category compliance (simplified)
    const byCategory: SLAComplianceByCategoryDto[] = [];

    return {
      overallCompliancePercent,
      byPriority,
      byCategory,
      generatedAt: new Date().toISOString(),
    };
  }

  // ------------------------------------------------------------------
  // Ticket Trends
  // ------------------------------------------------------------------
  async getTicketTrends(
    tenantId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<TicketTrendsDto> {
    const tickets = await this.ticketRepo.find({
      where: { tenantId, deletedAt: null },
    });

    // Build daily trend points
    const trendMap = new Map<string, TicketTrendPointDto>();
    const current = new Date(startDate);
    current.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(0, 0, 0, 0);

    while (current <= end) {
      const dateStr = current.toISOString().split('T')[0];
      trendMap.set(dateStr, {
        date: dateStr,
        created: 0,
        resolved: 0,
        closed: 0,
      });
      current.setDate(current.getDate() + 1);
    }

    for (const ticket of tickets) {
      const createdDate = ticket.createdAt.toISOString().split('T')[0];
      if (trendMap.has(createdDate)) {
        trendMap.get(createdDate)!.created++;
      }
      if (ticket.resolvedAt) {
        const resolvedDate = ticket.resolvedAt.toISOString().split('T')[0];
        if (trendMap.has(resolvedDate)) {
          trendMap.get(resolvedDate)!.resolved++;
        }
      }
      if (ticket.closedAt) {
        const closedDate = ticket.closedAt.toISOString().split('T')[0];
        if (trendMap.has(closedDate)) {
          trendMap.get(closedDate)!.closed++;
        }
      }
    }

    return {
      trends: Array.from(trendMap.values()).sort(
        (a, b) => a.date.localeCompare(b.date),
      ),
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
    };
  }

  // ------------------------------------------------------------------
  // Custom Reports
  // ------------------------------------------------------------------
  async createCustomReport(
    dto: CreateCustomReportDto,
    user: User,
  ): Promise<CustomReportResponseDto> {
    const report = this.reportRepo.create({
      ...dto,
      tenantId: user.tenantId,
      createdById: user.id,
    });

    const saved = await this.reportRepo.save(report);

    return this.mapCustomReportToDto(saved);
  }

  async getCustomReports(
    tenantId: string,
  ): Promise<CustomReportResponseDto[]> {
    const reports = await this.reportRepo.findByTenant(tenantId);
    return reports.map((r) => this.mapCustomReportToDto(r));
  }

  async getCustomReport(
    id: string,
    tenantId: string,
  ): Promise<CustomReportResponseDto> {
    const report = await this.reportRepo.findOne({
      where: { id, tenantId },
    });
    if (!report) {
      throw new NotFoundException('Custom report not found');
    }
    return this.mapCustomReportToDto(report);
  }

  async deleteCustomReport(
    id: string,
    tenantId: string,
  ): Promise<{ success: boolean }> {
    const result = await this.reportRepo.delete({ id, tenantId });
    if (result.affected === 0) {
      throw new NotFoundException('Custom report not found');
    }
    return { success: true };
  }

  async runCustomReport(
    id: string,
    tenantId: string,
    format: ReportFormat = ReportFormat.CSV,
  ): Promise<{ content: string; filename: string; mimeType: string }> {
    const report = await this.reportRepo.findOne({
      where: { id, tenantId },
    });
    if (!report) {
      throw new NotFoundException('Custom report not found');
    }

    // Fetch tickets based on filters
    const tickets = await this.ticketRepo.find({
      where: { tenantId, deletedAt: null },
    });

    // Generate CSV content
    const records = tickets.map((t) => ({
      id: t.id,
      ticketNumber: t.ticketNumber,
      title: t.title,
      status: t.status,
      priorityId: t.priorityId,
      categoryId: t.categoryId,
      requesterId: t.requesterId,
      assigneeId: t.assigneeId,
      createdAt: t.createdAt,
      resolvedAt: t.resolvedAt,
      slaBreached: t.isSlaBreached,
    }));

    const content = csv.stringify(records, { header: true });
    const filename = `${report.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`;

    // Update last run
    report.lastRunAt = new Date();
    await this.reportRepo.save(report);

    return {
      content,
      filename,
      mimeType: format === ReportFormat.CSV ? 'text/csv' : 'application/pdf',
    };
  }

  // ------------------------------------------------------------------
  // Scheduled Reports
  // ------------------------------------------------------------------
  async runScheduledReports(): Promise<{ run: number; skipped: number }> {
    const now = new Date();
    const reports = await this.reportRepo.findActiveDueForRun(now);

    let runCount = 0;
    let skippedCount = 0;

    for (const report of reports) {
      try {
        const shouldRun = this.isReportDue(report, now);
        if (shouldRun) {
          await this.runCustomReport(
            report.id,
            report.tenantId,
            report.format as ReportFormat,
          );
          runCount++;
        } else {
          skippedCount++;
        }
      } catch (error) {
        this.logger.error(
          `Failed to run scheduled report ${report.id}: ${error.message}`,
        );
        skippedCount++;
      }
    }

    return { run: runCount, skipped: skippedCount };
  }

  private isReportDue(report: CustomReport, now: Date): boolean {
    if (!report.nextRunAt) return true;
    return now >= new Date(report.nextRunAt);
  }

  // ------------------------------------------------------------------
  // Private Helpers
  // ------------------------------------------------------------------
  private mapDashboardMetricsToDto(
    metrics: DashboardMetrics,
  ): DashboardMetricsDto {
    return {
      metricDate: metrics.metricDate.toISOString().split('T')[0],
      totalTickets: metrics.totalTickets,
      openTickets: metrics.openTickets,
      closedTickets: metrics.closedTickets,
      resolvedTickets: metrics.resolvedTickets,
      breachedTickets: metrics.breachedTickets,
      slaCompliancePercent: metrics.slaCompliancePercent,
      avgResolutionHours: metrics.avgResolutionHours,
      avgResponseHours: metrics.avgResponseHours,
      ticketVolumeByPriority: Object.entries(
        metrics.ticketVolumeByPriority,
      ).map(([priority, count]) => ({ priority, count })),
      ticketVolumeByCategory: Object.entries(
        metrics.ticketVolumeByCategory,
      ).map(([category, count]) => ({ category, count })),
      generatedAt: metrics.createdAt.toISOString(),
    };
  }

  private mapCustomReportToDto(
    report: CustomReport,
  ): CustomReportResponseDto {
    return {
      id: report.id,
      name: report.name,
      description: report.description ?? null,
      reportType: report.reportType,
      filters: report.filters,
      format: report.format,
      frequency: report.frequency,
      recipients: report.recipients,
      isActive: report.isActive,
      lastRunAt: report.lastRunAt?.toISOString() ?? null,
      nextRunAt: report.nextRunAt?.toISOString() ?? null,
      createdAt: report.createdAt.toISOString(),
    };
  }
}
