import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { AuthUser } from '../common/auth-user';

export interface UpdateArticleInput {
  title?: string;
  summary?: string | null;
  content?: string;
  categoryId?: string | null;
  status?: string;
  tags?: string[] | string | null;
  changeNote?: string;
}

/**
 * Article editing with real version snapshots. Generic article CRUD remains
 * available for administration; the Knowledge page uses this service so every
 * edit is preserved in KbArticleVersion.
 */
@Injectable()
export class KnowledgeService {
  constructor(private readonly prisma: PrismaService) {}

  async updateArticle(id: string, body: UpdateArticleInput, user: AuthUser) {
    const article = await this.prisma.kbArticle.findFirst({ where: { id, deletedAt: null } });
    if (!article) throw new NotFoundException('Article not found');

    // Preserve the current version before overwriting. Seed data may already
    // contain a v1 snapshot, so skip when that exact version exists.
    const existingSnapshot = await this.prisma.kbArticleVersion.findUnique({
      where: { articleId_version: { articleId: id, version: article.version } },
    }).catch(() => null);

    if (!existingSnapshot) {
      await this.prisma.kbArticleVersion.create({
        data: {
          articleId: id,
          version: article.version,
          title: article.title,
          content: article.content,
          editedById: user.id,
          changeNote: 'Pre-edit snapshot',
        },
      });
    }

    const data: Record<string, unknown> = {};
    if (body.title !== undefined) data.title = body.title;
    if (body.summary !== undefined) data.summary = body.summary;
    if (body.content !== undefined) data.content = body.content;
    if (body.categoryId !== undefined) data.categoryId = body.categoryId || null;
    if (body.status !== undefined) {
      data.status = body.status;
      if (body.status === 'PUBLISHED' && !article.publishedAt) data.publishedAt = new Date();
    }
    if (body.tags !== undefined) {
      data.tags = Array.isArray(body.tags) ? JSON.stringify(body.tags) : body.tags;
    }
    data.version = { increment: 1 };

    return this.prisma.kbArticle.update({ where: { id }, data });
  }

  async versions(articleId: string) {
    const article = await this.prisma.kbArticle.findFirst({ where: { id: articleId, deletedAt: null } });
    if (!article) throw new NotFoundException('Article not found');
    return this.prisma.kbArticleVersion.findMany({
      where: { articleId },
      orderBy: { version: 'desc' },
      select: { id: true, version: true, title: true, changeNote: true, editedById: true, createdAt: true },
    });
  }
}
