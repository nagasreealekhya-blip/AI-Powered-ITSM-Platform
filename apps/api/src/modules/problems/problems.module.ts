/**
 * Problems Module — problem management domain.
 * Entities: Problem, KnownError, ProblemIncidentLink.
 * Dependencies: Incidents (Ticket), KB (KBArticle), Auth (User).
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProblemsController } from './problems.controller';
import { ProblemService } from './services/problem.service';
import { ProblemRepository } from './repositories/problem.repository';
import {
  Problem,
  KnownError,
  ProblemIncidentLink,
} from './entities';
import { Ticket } from '../incidents/entities/ticket.entity';
import { KBArticle } from '../kb/entities/kb-article.entity';
import { User } from '../auth/entities/user.entity';
import { IncidentsModule } from '../incidents/incidents.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Problem,
      KnownError,
      ProblemIncidentLink,
      Ticket,
      KBArticle,
      User,
    ]),
    IncidentsModule,
  ],
  controllers: [ProblemsController],
  providers: [ProblemService, ProblemRepository],
  exports: [ProblemService],
})
export class ProblemsModule {}
