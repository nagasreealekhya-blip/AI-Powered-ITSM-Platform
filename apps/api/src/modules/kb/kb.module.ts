/**
 * KB Module — knowledge base domain.
 * Entities: KBArticle, KBFeedback, KBCategory.
 * Dependencies: Incidents (Ticket), Auth (User).
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { KBController } from './kb.controller';
import { KBService } from './services/kb.service';
import { KBArticleRepository } from './repositories/kb-article.repository';
import { KBCategoryRepository } from './repositories/kb-category.repository';
import { KBArticle, KBFeedback, KBCategory } from './entities';
import { Ticket } from '../incidents/entities/ticket.entity';
import { User } from '../auth/entities/user.entity';
import { IncidentsModule } from '../incidents/incidents.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([KBArticle, KBFeedback, KBCategory, Ticket, User]),
    IncidentsModule,
  ],
  controllers: [KBController],
  providers: [KBService, KBArticleRepository, KBCategoryRepository],
  exports: [KBService],
})
export class KBModule {}
