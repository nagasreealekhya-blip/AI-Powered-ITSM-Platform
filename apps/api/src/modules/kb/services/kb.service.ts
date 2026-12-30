/**
 * KBService — knowledge base business logic.
 * Handles article CRUD, full-text search, feedback, categories,
 * and AI-assisted article generation from resolved tickets.
 */
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { KBArticle } from '../entities/kb-article.entity';
import { KBCategory } from '../entities/kb-category.entity';
import { KBFeedback } from '../entities/kb-feedback.entity';
import { KBArticleRepository } from '../repositories/kb-article.repository';
import { KBCategoryRepository } from '../repositories/kb-category.repository';
import { User } from '../../auth/entities/user.entity';
import { Ticket } from '../../incidents/entities/ticket.entity';
import { CreateKBArticleDto } from '../dto/create-kb-article.dto';
import { UpdateKBArticleDto } from '../dto/update-kb-article.dto';
import { KBArticleResponseDto } from '../dto/kb-article-response.dto';
import { KBFeedbackDto } from '../dto/kb-feedback.dto';
import { SearchKbDto } from '../dto/search-kb.dto';
import { GenerateKBFromTicketDto } from '../dto/generate-kb-from-ticket.dto';
import { CreateKBCategoryDto } from '../dto/create-kb-category.dto';
import { KBCategoryResponseDto } from '../dto/kb-category-response.dto';
import { KBArticleStatus } from '../enums/kb-article-status.enum';
import { hasAnyRole, hasPermission } from '../../../common/utils/user-context';

@Injectable()
export class KBService {
  private readonly logger = new Logger(KBService.name);

  constructor(
    @InjectRepository(KBArticle)
    private readonly articleRepo: KBArticleRepository,
    @InjectRepository(KBFeedback)
    private readonly feedbackRepo: Repository<KBFeedback>,
    @InjectRepository(KBCategory)
    private readonly categoryRepo: KBCategoryRepository,
    @InjectRepository(Ticket)
    private readonly ticketRepo: Repository<Ticket>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource
  ) {}

  // ------------------------------------------------------------------
  // Article CRUD
  // ------------------------------------------------------------------
  async createArticle(dto: CreateKBArticleDto, author: User): Promise<KBArticleResponseDto> {
    const slug = dto.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const article = new KBArticle();
    Object.assign(article, {
      ...dto,
      tenantId: author.tenantId,
      slug,
      tags: dto.tags ?? [],
      status: dto.status ?? KBArticleStatus.DRAFT,
      aiGenerated: dto.aiGenerated ?? false,
      aiSourceTicketId: dto.aiSourceTicketId ?? undefined,
      viewCount: 0,
      helpfulCount: 0,
      notHelpfulCount: 0,
    });

    if (article.categoryId) {
      const category = await this.categoryRepo.findOne({
        where: { id: article.categoryId, tenantId: author.tenantId },
      });
      if (!category) {
        throw new BadRequestException('KB category not found for this tenant');
      }
    }

    if (dto.status === KBArticleStatus.PUBLISHED) {
      article.publishedAt = new Date();
    }

    const saved = await this.articleRepo.save(article);

    this.logger.log(`KB article created: ${saved.title} by ${author.email}`);

    return this.mapArticleToResponse(saved);
  }

  async getArticles(dto: SearchKbDto, tenantId: string) {
    return this.articleRepo.search(tenantId, {
      q: dto.q,
      categoryId: dto.categoryId,
      status: dto.status,
      page: dto.page,
      limit: dto.limit,
      sortBy: dto.sortBy,
      sortOrder: dto.sortOrder,
    });
  }

  async getArticle(id: string, user: User): Promise<KBArticleResponseDto> {
    const article = await this.articleRepo.findOne({
      where: { id, tenantId: user.tenantId },
      relations: ['category', 'author'],
    });

    if (!article || article.tenantId !== user.tenantId) {
      throw new NotFoundException('KB article not found');
    }

    // RBAC: only published articles visible to non-authors unless they have manage permission
    const canManage =
      hasAnyRole(user as any, ['admin', 'manager']) || hasPermission(user as any, 'kb', 'manage');

    if (
      article.status !== KBArticleStatus.PUBLISHED &&
      !canManage &&
      article.authorId !== user.id
    ) {
      throw new ForbiddenException('Article is not published');
    }

    // Increment view count
    await this.articleRepo.incrementViewCount(id);

    return this.mapArticleToResponse(article);
  }

  async updateArticle(
    id: string,
    dto: UpdateKBArticleDto,
    user: User
  ): Promise<KBArticleResponseDto> {
    const article = await this.articleRepo.findOne({
      where: { id, tenantId: user.tenantId },
    });

    if (!article || article.tenantId !== user.tenantId) {
      throw new NotFoundException('KB article not found');
    }

    // RBAC: only author or manage permission
    const canManage =
      hasAnyRole(user as any, ['admin', 'manager']) || hasPermission(user as any, 'kb', 'manage');

    if (article.authorId !== user.id && !canManage) {
      throw new ForbiddenException('You can only edit your own articles');
    }

    if (dto.title !== undefined) {
      article.title = dto.title;
      article.slug = dto.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }

    if (dto.content !== undefined) article.content = dto.content;
    if (dto.summary !== undefined) article.summary = dto.summary;
    if (dto.categoryId !== undefined) {
      if (dto.categoryId) {
        const category = await this.categoryRepo.findOne({
          where: { id: dto.categoryId, tenantId: user.tenantId },
        });
        if (!category) {
          throw new BadRequestException('KB category not found for this tenant');
        }
      }
      article.categoryId = dto.categoryId;
    }
    if (dto.tags !== undefined) article.tags = dto.tags;
    if (dto.status !== undefined) {
      article.status = dto.status;
      if (dto.status === KBArticleStatus.PUBLISHED && !article.publishedAt) {
        article.publishedAt = new Date();
      }
    }

    const saved = await this.articleRepo.save(article);

    this.logger.log(`KB article updated: ${saved.title} by ${user.email}`);

    return this.mapArticleToResponse(saved);
  }

  async deleteArticle(id: string, user: User): Promise<{ success: boolean }> {
    const article = await this.articleRepo.findOne({
      where: { id, tenantId: user.tenantId },
    });

    if (!article || article.tenantId !== user.tenantId) {
      throw new NotFoundException('KB article not found');
    }

    const canManage =
      hasAnyRole(user as any, ['admin', 'manager']) || hasPermission(user as any, 'kb', 'manage');

    if (article.authorId !== user.id && !canManage) {
      throw new ForbiddenException('You can only delete your own articles');
    }

    await this.articleRepo.delete({ id, tenantId: user.tenantId });

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Article Feedback
  // ------------------------------------------------------------------
  async submitFeedback(
    articleId: string,
    dto: KBFeedbackDto,
    user: User
  ): Promise<{ success: boolean; helpfulnessScore: number }> {
    const article = await this.articleRepo.findOne({
      where: { id: articleId, tenantId: user.tenantId },
    });

    if (!article || article.tenantId !== user.tenantId) {
      throw new NotFoundException('KB article not found');
    }

    // Check if user already gave feedback
    const existing = await this.feedbackRepo.findOne({
      where: { articleId, userId: user.id },
    });

    if (existing) {
      // Update existing feedback
      const oldHelpful = existing.helpful;
      existing.helpful = dto.helpful;
      existing.comment = dto.comment ?? undefined;

      // Adjust counts
      if (oldHelpful && !dto.helpful) {
        article.helpfulCount = Math.max(0, article.helpfulCount - 1);
        article.notHelpfulCount += 1;
      } else if (!oldHelpful && dto.helpful) {
        article.notHelpfulCount = Math.max(0, article.notHelpfulCount - 1);
        article.helpfulCount += 1;
      }

      await this.feedbackRepo.save(existing);
      await this.articleRepo.save(article);
    } else {
      // Create new feedback
      await this.feedbackRepo.save({
        articleId,
        userId: user.id,
        helpful: dto.helpful,
        comment: dto.comment ?? undefined,
      } as any);

      // Increment counts
      if (dto.helpful) {
        article.helpfulCount += 1;
      } else {
        article.notHelpfulCount += 1;
      }
      await this.articleRepo.save(article);
    }

    const total = article.helpfulCount + article.notHelpfulCount;
    const helpfulnessScore = total > 0 ? article.helpfulCount / total : 0;

    this.logger.log(
      `KB feedback submitted for article ${articleId}: helpful=${dto.helpful} by ${user.email}`
    );

    return { success: true, helpfulnessScore };
  }

  // ------------------------------------------------------------------
  // AI-Assisted Article Generation from Ticket
  // ------------------------------------------------------------------
  async generateArticleFromTicket(
    dto: GenerateKBFromTicketDto,
    author: User
  ): Promise<KBArticleResponseDto> {
    // Find the ticket
    const ticket = await this.ticketRepo.findOne({
      where: { id: dto.ticketId, tenantId: author.tenantId },
    });

    if (!ticket || ticket.tenantId !== author.tenantId) {
      throw new NotFoundException('Ticket not found');
    }

    if (ticket.status !== 'resolved' && ticket.status !== 'closed') {
      throw new BadRequestException('Only resolved or closed tickets can generate KB articles');
    }

    // Generate slug from title override or ticket title
    const title = dto.titleOverride || `KB: ${ticket.title}`;
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    // Create AI-generated article draft
    const article = new KBArticle();
    Object.assign(article, {
      tenantId: author.tenantId,
      title,
      slug,
      content: `## Resolution\n\n${ticket.description || 'No description available.'}\n\n---\n*This article was AI-generated from ticket ${ticket.ticketNumber}. Please review and verify before publishing.*`,
      summary: ticket.description?.substring(0, 200) || undefined,
      categoryId: dto.categoryId ?? ticket.categoryId ?? undefined,
      tags: [ticket.source ?? 'ticket'],
      status: KBArticleStatus.DRAFT,
      aiGenerated: true,
      aiSourceTicketId: ticket.id,
      viewCount: 0,
      helpfulCount: 0,
      notHelpfulCount: 0,
      authorId: author.id,
    });

    const saved = await this.articleRepo.save(article);

    this.logger.log(
      `AI-generated KB article draft: ${saved.title} from ticket ${ticket.ticketNumber}`
    );

    return this.mapArticleToResponse(saved);
  }

  // ------------------------------------------------------------------
  // Category CRUD
  // ------------------------------------------------------------------
  async createCategory(dto: CreateKBCategoryDto, tenantId: string): Promise<KBCategoryResponseDto> {
    const slug = dto.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const category = this.categoryRepo.create({
      ...dto,
      tenantId,
      slug,
      sortOrder: dto.sortOrder ?? 0,
    });

    const saved = await this.categoryRepo.save(category);

    return this.mapCategoryToResponse(saved);
  }

  async getCategories(tenantId: string): Promise<KBCategoryResponseDto[]> {
    const categories = await this.categoryRepo.findByTenant(tenantId);
    return categories.map((c) => this.mapCategoryToResponse(c));
  }

  async getCategory(id: string, tenantId: string): Promise<KBCategoryResponseDto> {
    const category = await this.categoryRepo.findOne({
      where: { id, tenantId },
    });

    if (!category) {
      throw new NotFoundException('KB category not found');
    }

    return this.mapCategoryToResponse(category);
  }

  // ------------------------------------------------------------------
  // Most Viewed Articles
  // ------------------------------------------------------------------
  async getMostViewed(tenantId: string, limit: number = 10): Promise<KBArticleResponseDto[]> {
    const articles = await this.articleRepo.getMostViewed(tenantId, limit);
    return articles.map((a) => this.mapArticleToResponse(a));
  }

  // ------------------------------------------------------------------
  // Private Helpers
  // ------------------------------------------------------------------
  private mapArticleToResponse(article: KBArticle): KBArticleResponseDto {
    return {
      id: article.id,
      tenantId: article.tenantId,
      categoryId: article.categoryId ?? null,
      title: article.title,
      slug: article.slug,
      content: article.content,
      summary: article.summary ?? null,
      tags: article.tags,
      status: article.status,
      author: {
        id: article.author?.id ?? '',
        name: article.author?.fullName ?? 'Unknown',
      },
      aiGenerated: article.aiGenerated,
      aiSourceTicketId: article.aiSourceTicketId ?? null,
      viewCount: article.viewCount,
      helpfulCount: article.helpfulCount,
      notHelpfulCount: article.notHelpfulCount,
      helpfulnessScore: article.helpfulnessScore,
      publishedAt: article.publishedAt?.toISOString() ?? null,
      createdAt: article.createdAt.toISOString(),
      updatedAt: article.updatedAt.toISOString(),
    };
  }

  private mapCategoryToResponse(category: KBCategory): KBCategoryResponseDto {
    return {
      id: category.id,
      tenantId: category.tenantId,
      parentId: category.parentId ?? null,
      name: category.name,
      slug: category.slug,
      description: category.description ?? null,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    };
  }
}
