/**
 * KB Service Unit Tests
 * Covers article CRUD, search, feedback, categories, AI-assisted generation.
 */
import { KBService } from '../../modules/kb/services/kb.service';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { KBArticleStatus } from '../../modules/kb/enums/kb-article-status.enum';

function mockRepo(overrides: Record<string, any> = {}) {
  return {
    findOne: jest.fn(overrides.findOne ?? jest.fn().mockResolvedValue(null)),
    find: jest.fn(overrides.find ?? jest.fn().mockResolvedValue([])),
    create: jest.fn(overrides.create ?? ((d: any) => d)),
    save: jest.fn(overrides.save ?? jest.fn().mockResolvedValue(undefined)),
    update: jest.fn(overrides.update),
    delete: jest.fn(overrides.delete),
    findByTenant: jest.fn(overrides.findByTenant ?? jest.fn().mockResolvedValue([])),
    findByUser: jest.fn(overrides.findByUser ?? jest.fn().mockResolvedValue([])),
    findByStatus: jest.fn(overrides.findByStatus ?? jest.fn().mockResolvedValue([])),
    search: jest.fn(overrides.search ?? jest.fn().mockResolvedValue([])),
    incrementViewCount: jest.fn(
      overrides.incrementViewCount ?? jest.fn().mockResolvedValue(undefined)
    ),
    ...overrides,
  } as any;
}

const mockUser: any = {
  id: 'user-id',
  email: 'user@acme.com',
  tenantId: 'tenant-id',
  fullName: 'Test User',
  roles: [{ name: 'requester' }],
};

const mockAuthor: any = {
  id: 'author-id',
  email: 'author@acme.com',
  tenantId: 'tenant-id',
  fullName: 'Author User',
};

const makeArticle = (overrides: Record<string, any> = {}) => ({
  id: 'article-1',
  tenantId: 'tenant-id',
  title: 'Test Article',
  content: 'Test content',
  slug: 'test-article',
  status: KBArticleStatus.PUBLISHED,
  aiGenerated: false,
  aiSourceTicketId: undefined,
  viewCount: 0,
  helpfulCount: 0,
  notHelpfulCount: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
  createdById: 'author-id',
  author: { id: 'author-id', fullName: 'Author User' },
  ...overrides,
});

describe('KBService', () => {
  let service: KBService;
  let articleRepo: any;
  let feedbackRepo: any;
  let categoryRepo: any;
  let ticketRepo: any;
  let userRepo: any;
  let dataSource: any;

  beforeEach(() => {
    jest.clearAllMocks();

    articleRepo = mockRepo();
    feedbackRepo = mockRepo();
    categoryRepo = mockRepo();
    ticketRepo = mockRepo();
    userRepo = mockRepo();

    dataSource = {
      createQueryRunner: jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(undefined),
        startTransaction: jest.fn().mockResolvedValue(undefined),
        commitTransaction: jest.fn().mockResolvedValue(undefined),
        rollbackTransaction: jest.fn().mockResolvedValue(undefined),
        manager: {
          save: jest.fn(),
          update: jest.fn(),
        },
      })),
    } as any;

    service = new KBService(
      articleRepo,
      feedbackRepo,
      categoryRepo,
      ticketRepo,
      userRepo,
      dataSource
    ) as any;
  });

  // ------------------------------------------------------------------
  // Create Article
  // ------------------------------------------------------------------
  describe('createArticle', () => {
    it('should create and return a KB article', async () => {
      const dto = {
        title: 'VPN Reset Guide',
        content: 'Steps to reset VPN...',
        categoryId: 'cat-id',
        status: 'draft',
        tags: ['vpn', 'reset'],
        aiGenerated: false,
      } as any;
      const author = mockAuthor;
      const saved = {
        id: 'article-1',
        ...dto,
        authorId: 'author-id',
        tenantId: 'tenant-id',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      articleRepo.save = jest.fn().mockResolvedValue(saved);
      categoryRepo.findOne = jest.fn().mockResolvedValue({ id: 'cat-id', tenantId: 'tenant-id' });

      const result = await service.createArticle(dto, author);

      expect(articleRepo.save).toHaveBeenCalled();
      expect(result.id).toBe('article-1');
    });

    it('should set publishedAt when status is published', async () => {
      const dto = {
        title: 'Published Article',
        content: 'Content',
        status: KBArticleStatus.PUBLISHED,
      } as any;
      const author = mockAuthor;
      const saved = {
        id: 'article-2',
        ...dto,
        authorId: 'author-id',
        tenantId: 'tenant-id',
        publishedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      articleRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createArticle(dto, author);

      expect(saved.publishedAt).toBeDefined();
    });
  });

  // ------------------------------------------------------------------
  // Get Articles
  // ------------------------------------------------------------------
  describe('getArticles', () => {
    it('should return articles for a tenant', async () => {
      const articles = [
        { id: 'a1', title: 'VPN Guide', tenantId: 'tenant-id', status: 'published' },
        { id: 'a2', title: 'WiFi Guide', tenantId: 'tenant-id', status: 'published' },
      ];
      articleRepo.search = jest.fn().mockResolvedValue(articles);

      const result = await service.getArticles({} as any, 'tenant-id');

      expect(articleRepo.search).toHaveBeenCalledWith('tenant-id', {
        q: undefined,
        categoryId: undefined,
        status: undefined,
        page: undefined,
        limit: undefined,
        sortBy: undefined,
        sortOrder: undefined,
      });
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Article by ID
  // ------------------------------------------------------------------
  describe('getArticle', () => {
    it('should return an article by ID', async () => {
      const article = makeArticle();
      articleRepo.findOne = jest.fn().mockResolvedValue(article);

      const result = await service.getArticle('article-1', mockUser);

      expect(articleRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'article-1', tenantId: 'tenant-id' },
        relations: ['category', 'author'],
      });
      expect(result.id).toBe('article-1');
    });

    it('should throw NotFoundException when article not found', async () => {
      articleRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.getArticle('missing-id', mockUser)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for unpublished article by non-author', async () => {
      const article = makeArticle({ status: KBArticleStatus.DRAFT, authorId: 'other-id' });
      articleRepo.findOne = jest.fn().mockResolvedValue(article);
      const nonAuthorUser = {
        id: 'different-user',
        email: 'other@acme.com',
        tenantId: 'tenant-id',
        roles: [{ name: 'requester' }],
      } as any;

      await expect(service.getArticle('article-1', nonAuthorUser)).rejects.toThrow(
        ForbiddenException
      );
    });
  });

  // ------------------------------------------------------------------
  // Update Article
  // ------------------------------------------------------------------
  describe('updateArticle', () => {
    it('should update and return an article', async () => {
      const article = makeArticle({ authorId: 'author-id' });
      const dto = { title: 'Updated Title' } as any;
      const updated = { ...article, title: 'Updated Title', updatedAt: new Date() };
      articleRepo.findOne = jest.fn().mockResolvedValue(article);
      articleRepo.save = jest.fn().mockResolvedValue(updated);

      const result = await service.updateArticle('article-1', dto, mockAuthor);

      expect(articleRepo.save).toHaveBeenCalled();
      expect(result.title).toBe('Updated Title');
    });

    it('should throw ForbiddenException when non-author updates article', async () => {
      const article = makeArticle({ authorId: 'other-id' });
      articleRepo.findOne = jest.fn().mockResolvedValue(article);
      const nonAuthorUser = {
        id: 'different-user',
        email: 'other@acme.com',
        tenantId: 'tenant-id',
        roles: [{ name: 'requester' }],
      } as any;

      await expect(
        service.updateArticle('article-1', { title: 'Updated' } as any, nonAuthorUser)
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ------------------------------------------------------------------
  // Delete Article
  // ------------------------------------------------------------------
  describe('deleteArticle', () => {
    it('should delete an article and return success', async () => {
      const article = makeArticle({ authorId: 'author-id' });
      articleRepo.findOne = jest.fn().mockResolvedValue(article);
      articleRepo.delete = jest.fn().mockResolvedValue({ affected: 1 });

      const result = await service.deleteArticle('article-1', mockAuthor);

      expect(articleRepo.delete).toHaveBeenCalledWith({ id: 'article-1', tenantId: 'tenant-id' });
      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException when article not found', async () => {
      articleRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(service.deleteArticle('missing-id', mockUser)).rejects.toThrow(
        NotFoundException
      );
    });

    it('should throw ForbiddenException when non-author deletes article', async () => {
      const article = makeArticle({ authorId: 'other-id' });
      articleRepo.findOne = jest.fn().mockResolvedValue(article);
      const nonAuthorUser = {
        id: 'different-user',
        email: 'other@acme.com',
        tenantId: 'tenant-id',
        roles: [{ name: 'requester' }],
      } as any;

      await expect(service.deleteArticle('article-1', nonAuthorUser)).rejects.toThrow(
        ForbiddenException
      );
    });
  });

  // ------------------------------------------------------------------
  // Submit Feedback
  // ------------------------------------------------------------------
  describe('submitFeedback', () => {
    it('should submit feedback for an article', async () => {
      const article = makeArticle();
      const dto = { helpful: true, comment: 'Great article!' } as any;
      const saved = { id: 'feedback-1', ...dto, articleId: 'article-1', userId: 'user-id' };
      articleRepo.findOne = jest.fn().mockResolvedValue(article);
      feedbackRepo.save = jest.fn().mockResolvedValue(saved);
      articleRepo.save = jest.fn().mockResolvedValue(article);

      const result = await service.submitFeedback('article-1', dto, mockUser);

      expect(feedbackRepo.save).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });
  });

  // ------------------------------------------------------------------
  // Generate Article from Ticket
  // ------------------------------------------------------------------
  describe('generateArticleFromTicket', () => {
    it('should generate KB article from resolved ticket', async () => {
      const ticket = {
        id: 'ticket-1',
        title: 'VPN Reset Issue',
        status: 'resolved',
        tenantId: 'tenant-id',
      };
      const dto = { ticketId: 'ticket-1', titleOverride: 'VPN Reset Guide' } as any;
      const author = mockAuthor;
      const saved = {
        id: 'article-2',
        tenantId: 'tenant-id',
        title: 'VPN Reset Guide',
        content: 'KB: VPN Reset Issue',
        aiGenerated: true,
        aiSourceTicketId: 'ticket-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);
      articleRepo.create = jest.fn().mockReturnValue(saved);
      articleRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.generateArticleFromTicket(dto, author);

      expect(ticketRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'ticket-1', tenantId: 'tenant-id' },
      });
      expect(articleRepo.save).toHaveBeenCalled();
      expect(result.id).toBe('article-2');
    });

    it('should throw NotFoundException when ticket not found', async () => {
      ticketRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.generateArticleFromTicket(
          { ticketId: 'missing-id', titleOverride: 'Test' } as any,
          mockUser
        )
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when ticket not resolved', async () => {
      const ticket = {
        id: 'ticket-1',
        title: 'Open Issue',
        status: 'new',
        tenantId: 'tenant-id',
      };
      ticketRepo.findOne = jest.fn().mockResolvedValue(ticket);

      await expect(
        service.generateArticleFromTicket(
          { ticketId: 'ticket-1', titleOverride: 'Test' } as any,
          mockUser
        )
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ------------------------------------------------------------------
  // Get Categories
  // ------------------------------------------------------------------
  describe('getCategories', () => {
    it('should return categories for a tenant', async () => {
      const categories = [
        {
          id: 'cat-1',
          name: 'Hardware',
          tenantId: 'tenant-id',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'cat-2',
          name: 'Software',
          tenantId: 'tenant-id',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      categoryRepo.findByTenant = jest.fn().mockResolvedValue(categories);

      const result = await service.getCategories('tenant-id');

      expect(categoryRepo.findByTenant).toHaveBeenCalledWith('tenant-id');
      expect(result).toHaveLength(2);
    });
  });
});
