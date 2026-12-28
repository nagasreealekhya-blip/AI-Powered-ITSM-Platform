/**
 * Analytics Module — analytics and reporting domain.
 * Entities: DashboardMetrics, AgentPerformance, CustomReport.
 * Dependencies: Incidents (Ticket), Auth (User).
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './services/analytics.service';
import { DashboardMetricsRepository } from './repositories/dashboard-metrics.repository';
import { AgentPerformanceRepository } from './repositories/agent-performance.repository';
import { CustomReportRepository } from './repositories/custom-report.repository';
import {
  DashboardMetrics,
  AgentPerformance,
  CustomReport,
} from './entities';
import { Ticket } from '../incidents/entities/ticket.entity';
import { User } from '../auth/entities/user.entity';
import { IncidentsModule } from '../incidents/incidents.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DashboardMetrics,
      AgentPerformance,
      CustomReport,
      Ticket,
      User,
    ]),
    IncidentsModule,
  ],
  controllers: [AnalyticsController],
  providers: [
    AnalyticsService,
    DashboardMetricsRepository,
    AgentPerformanceRepository,
    CustomReportRepository,
  ],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
