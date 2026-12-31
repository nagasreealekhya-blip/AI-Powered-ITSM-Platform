import { Controller, Get, Param, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AnalyticsService } from './analytics.service';
import { RequirePermissions } from '../common/decorators';
import { Permissions } from '@resolveiq/shared';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('dashboard')
  dashboard() {
    return this.analytics.dashboard();
  }

  @Get('agent-performance')
  @RequirePermissions(Permissions.REPORTS_READ)
  agentPerformance() {
    return this.analytics.agentPerformance();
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
