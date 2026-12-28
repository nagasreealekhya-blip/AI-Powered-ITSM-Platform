/**
 * Analytics Controller — REST API for analytics and reporting.
 * Endpoints: dashboard metrics, agent performance, SLA compliance,
 * ticket trends, custom reports (CRUD, run, export), scheduled reports.
 */
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Res,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Response } from 'express';
import { AnalyticsService } from './services/analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';
import { CustomReportResponseDto } from './dto/custom-report.dto';
import { CreateCustomReportDto } from './dto/custom-report.dto';
import { ReportFormat } from './entities/custom-report.entity';

@ApiTags('analytics')
@ApiBearerAuth('access-token')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  // ------------------------------------------------------------------
  // Dashboard Metrics
  // ------------------------------------------------------------------
  @Get('dashboard')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('analytics:read')
  @ApiOperation({ summary: 'Get executive dashboard metrics' })
  @ApiResponse({ status: 200, description: 'Dashboard metrics' })
  async getDashboard(
    @CurrentUser() user: User,
    @Query('date') date?: string,
  ) {
    const metricDate = date ? new Date(date) : undefined;
    return this.service.getDashboardMetrics(user.tenantId, metricDate);
  }

  @Post('dashboard/compute')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('analytics:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Compute dashboard metrics for a date' })
  @ApiResponse({ status: 200, description: 'Metrics computed' })
  async computeDashboard(
    @Body() body: { date: string },
    @CurrentUser() user: User,
  ) {
    return this.service.computeDashboardMetrics(user.tenantId, new Date(body.date));
  }

  // ------------------------------------------------------------------
  // Agent Performance
  // ------------------------------------------------------------------
  @Get('agents/performance')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'viewer')
  @Permissions('analytics:read')
  @ApiOperation({ summary: 'Get agent performance metrics' })
  @ApiResponse({ status: 200, description: 'Agent performance list' })
  async getAgentPerformance(
    @CurrentUser() user: User,
    @Query('date') date?: string,
  ) {
    const metricDate = date ? new Date(date) : undefined;
    return this.service.getAgentPerformance(user.tenantId, metricDate);
  }

  // ------------------------------------------------------------------
  // SLA Compliance
  // ------------------------------------------------------------------
  @Get('sla/compliance')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('analytics:read')
  @ApiOperation({ summary: 'Get SLA compliance metrics' })
  @ApiResponse({ status: 200, description: 'SLA compliance by priority/category' })
  async getSLACompliance(@CurrentUser() user: User) {
    return this.service.getSLACompliance(user.tenantId);
  }

  // ------------------------------------------------------------------
  // Ticket Trends
  // ------------------------------------------------------------------
  @Get('tickets/trends')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'viewer')
  @Permissions('analytics:read')
  @ApiOperation({ summary: 'Get ticket volume trends for charts' })
  @ApiResponse({ status: 200, description: 'Ticket trends over time' })
  async getTicketTrends(
    @CurrentUser() user: User,
    @Query('start') start: string,
    @Query('end') end: string,
  ) {
    const startDate = start ? new Date(start) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = end ? new Date(end) : new Date();
    return this.service.getTicketTrends(user.tenantId, startDate, endDate);
  }

  // ------------------------------------------------------------------
  // Custom Reports
  // ------------------------------------------------------------------
  @Post('reports')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('analytics:manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a custom report' })
  @ApiResponse({ status: 201, type: CustomReportResponseDto })
  async createReport(
    @Body() dto: CreateCustomReportDto,
    @CurrentUser() user: User,
  ): Promise<CustomReportResponseDto> {
    return this.service.createCustomReport(dto, user);
  }

  @Get('reports')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'viewer')
  @Permissions('analytics:read')
  @ApiOperation({ summary: 'List custom reports' })
  @ApiResponse({ status: 200, type: [CustomReportResponseDto] })
  async listReports(@CurrentUser() user: User): Promise<CustomReportResponseDto[]> {
    return this.service.getCustomReports(user.tenantId);
  }

  @Get('reports/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'viewer')
  @Permissions('analytics:read')
  @ApiOperation({ summary: 'Get custom report by ID' })
  @ApiResponse({ status: 200, type: CustomReportResponseDto })
  async getReport(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<CustomReportResponseDto> {
    return this.service.getCustomReport(id, user.tenantId);
  }

  @Delete('reports/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin')
  @Permissions('analytics:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a custom report' })
  @ApiResponse({ status: 200, description: 'Report deleted' })
  async deleteReport(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ): Promise<{ success: boolean }> {
    return this.service.deleteCustomReport(id, user.tenantId);
  }

  @Post('reports/:id/run')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('analytics:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Run a custom report and export' })
  @ApiResponse({ status: 200, description: 'Report content' })
  async runReport(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Query('format') format: ReportFormat = ReportFormat.CSV,
    @Res() res: Response,
  ) {
    const result = await this.service.runCustomReport(
      id,
      user.tenantId,
      format,
    );

    res.set({
      'Content-Type': result.mimeType,
      'Content-Disposition': `attachment; filename="${result.filename}"`,
    });
    return res.send(result.content);
  }

  // ------------------------------------------------------------------
  // Scheduled Reports (admin only, typically called by cron)
  // ------------------------------------------------------------------
  @Post('reports/scheduled/run')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin')
  @Permissions('analytics:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Run all due scheduled reports' })
  @ApiResponse({ status: 200, description: 'Scheduled report run results' })
  async runScheduledReports() {
    return this.service.runScheduledReports();
  }
}
