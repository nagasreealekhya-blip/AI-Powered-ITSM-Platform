/**
 * Incidents Module — incident ticket management domain.
 * Entities: Ticket, TicketCategory, TicketPriority, TicketComment, TicketAttachment, TicketAudit.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IncidentsController } from './incidents.controller';
import { IncidentsService } from './incidents.service';
import { TicketRepository } from './repositories/ticket.repository';
import {
  Ticket,
  TicketCategory,
  TicketPriority,
  TicketComment,
  TicketAttachment,
  TicketAudit,
} from './entities';
import { AuthModule } from '../auth/auth.module';
import { AiClientModule } from '../ai-client/ai-client.module';
import { AttachmentsService } from '../attachments/attachments.service';
import { EventModule } from '../events/event.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Ticket,
      TicketCategory,
      TicketPriority,
      TicketComment,
      TicketAttachment,
      TicketAudit,
    ]),
    AuthModule,
    AiClientModule,
    EventModule,
  ],
  controllers: [IncidentsController],
  providers: [IncidentsService, TicketRepository, AttachmentsService],
  exports: [IncidentsService, AttachmentsService],
})
export class IncidentsModule {}
