import { Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@resolveiq/shared';
import { SlaService } from './sla.service';
import { RequirePermissions } from '../common/decorators';

@ApiTags('sla')
@ApiBearerAuth()
@Controller('sla')
export class SlaController {
  constructor(private readonly sla: SlaService) {}

  @Post('scan')
  @RequirePermissions(Permissions.SLA_MANAGE)
  @ApiOperation({ summary: 'Run the SLA breach + escalation scan immediately' })
  scan() {
    return this.sla.scanBreaches();
  }
}
