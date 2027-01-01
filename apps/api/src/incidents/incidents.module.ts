import { Module } from '@nestjs/common';
import { IncidentsService } from './incidents.service';
import { IncidentsController } from './incidents.controller';
import { IncidentAccessService } from './incident-access.service';
import { SlaModule } from '../sla/sla.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { WorkflowModule } from '../workflow/workflow.module';

@Module({
  imports: [SlaModule, NotificationsModule, WorkflowModule],
  providers: [IncidentsService, IncidentAccessService],
  controllers: [IncidentsController],
  exports: [IncidentsService, IncidentAccessService],
})
export class IncidentsModule {}
