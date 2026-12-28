/**
 * Changes Module — change management domain.
 * Entities: ChangeRequest, ChangeApproval.
 * Dependencies: Incidents (Ticket), Auth (User).
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChangesController } from './changes.controller';
import { ChangeService } from './services/change.service';
import { ChangeRequestRepository } from './repositories/change-request.repository';
import {
  ChangeRequest,
  ChangeApproval,
} from './entities';
import { Ticket } from '../incidents/entities/ticket.entity';
import { User } from '../auth/entities/user.entity';
import { IncidentsModule } from '../incidents/incidents.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ChangeRequest,
      ChangeApproval,
      Ticket,
      User,
    ]),
    IncidentsModule,
  ],
  controllers: [ChangesController],
  providers: [ChangeService, ChangeRequestRepository],
  exports: [ChangeService],
})
export class ChangesModule {}
