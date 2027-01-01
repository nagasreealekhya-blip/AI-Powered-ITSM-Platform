import { Controller, Get, Param, Post, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AnalyticsService } from './analytics.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import { Permissions } from '@resolveiq/shared';
import type { AuthUser } from '../common/auth-user';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.analytics.dashboard(user);
  }

  @Get('agent-performance')
  @RequirePermissions(Permissions.REPORTS_READ)
  agentPerformance() {
    return this.analytics.agentPerformance();
  }

  @Post('reports/:id/run')
  @RequirePermissions(Permissions.REPORTS_READ)
  async runReport(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const { filename, csv } = await this.analytics.runReport(id, user);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  @Get('export/:resource')
  @RequirePermissions(Permissions.REPORTS_READ)
  async exportCsv(@Param('resource') resource: string, @Res() res: Response) {
    const { filename, csv } = await this.analytics.exportCsv(resource);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }
}
