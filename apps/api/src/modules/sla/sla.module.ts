/**
 * SLA Module — SLA policies, breach detection, escalation, and metrics.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SLAController } from './sla.controller';
import { SLAService } from './services/sla.service';
import {
  SLAPolicy,
  SLABreach,
  Escalation,
} from './entities';
import { Ticket } from '../incidents/entities/ticket.entity';
import { TicketPriority } from '../incidents/entities/ticket-priority.entity';
import { TicketCategory } from '../incidents/entities/ticket-category.entity';
import { IncidentsModule } from '../incidents/incidents.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SLAPolicy,
      SLABreach,
      Escalation,
      Ticket,
      TicketPriority,
      TicketCategory,
    ]),
    IncidentsModule,
  ],
  controllers: [SLAController],
  providers: [SLAService],
  exports: [SLAService],
})
export class SLAModule {}
