/**
 * KBArticleRepository — custom query methods for KB articles.
 * Supports full-text search, category filtering, and status-based queries.
 */
import { Repository, EntityRepository } from 'typeorm';
import { KBArticle } from '../entities/kb-article.entity';

@EntityRepository(KBArticle)
export class KBArticleRepository extends Repository<KBArticle> {
  /**
   * Search KB articles using PostgreSQL full-text search.
   */
  async search(
    tenantId: string,
    {
      q,
      categoryId,
      status = 'published',
      page = 1,
      limit = 20,
      sortBy = 'viewCount',
      sortOrder = 'DESC',
    }: {
      q?: string;
      categoryId?: string;
      status?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: 'ASC' | 'DESC';
    },
  ) {
    const query = this.createQueryBuilder('article')
      .where('article.tenantId = :tenantId', { tenantId })
      .andWhere('article.deletedAt IS NULL')
      .leftJoinAndSelect('article.category', 'category')
      .leftJoinAndSelect('article.author', 'author');

    if (status) {
      query.andWhere('article.status = :status', { status });
    }

    if (categoryId) {
      query.andWhere('article.categoryId = :categoryId', { categoryId });
    }

    // Full-text search using PostgreSQL to_tsvector
    if (q) {
      query.andWhere(
        `to_tsvector('english', article.title || ' ' || coalesce(article.content, '')) @@ plainto_tsquery('english', :q)`,
        { q },
      );
      query.orderBy(
        `ts_rank_cd(to_tsvector('english', article.title || ' ' || coalesce(article.content, '')), plainto_tsquery('english', :q))`,
        'DESC',
      );
    } else {
      query.orderBy(`article.${sortBy}`, sortOrder);
    }

    query.skip((page - 1) * limit);
    query.take(limit);

    const [data, total] = await query.getManyAndCount();

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Find articles by category.
   */
  async findByCategory(
    tenantId: string,
    categoryId: string,
    { page = 1, limit = 20 }: { page?: number; limit?: number },
  ) {
    return this.search(tenantId, {
      categoryId,
      status: 'published',
      page,
      limit,
      sortBy: 'viewCount',
      sortOrder: 'DESC',
    });
  }

  /**
   * Increment view count for an article.
   */
  async incrementViewCount(id: string): Promise<void> {
    await this.increment({ id }, 'viewCount', 1);
  }

  /**
   * Get most viewed articles.
   */
  async getMostViewed(
    tenantId: string,
    limit: number = 10,
  ): Promise<KBArticle[]> {
    return this.find({
      where: { tenantId, status: 'published', deletedAt: null },
      order: { viewCount: 'DESC' },
      take: limit,
    });
  }
}
