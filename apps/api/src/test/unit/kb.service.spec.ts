/**
 * KB Service Unit Tests
 * Covers article CRUD, feedback, categories, and AI-assisted generation.
 */
import { KBService } from '../../modules/kb/services/kb.service';
import { NotFoundException, ForbiddenException } from '@nestjs/common';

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
    createQueryBuilder: jest.fn(overrides.createQueryBuilder),
    search: jest.fn(overrides.search ?? jest.fn().mockResolvedValue([])),
    incrementViewCount: jest.fn(overrides.incrementViewCount ?? jest.fn().mockResolvedValue(undefined)),
    ...overrides,
  } as any;
}

const mockUser: any = {
  id: 'user-id',
  tenantId: 'tenant-id',
  email: 'admin@acme.com',
  fullName: 'Admin User',
  roles: [{ name: 'admin' }],
};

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
      dataSource,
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
      };
      const author = { id: 'user-id', tenantId: 'tenant-id', email: 'admin@acme.com' };
      const saved = { id: 'article-id', ...dto, authorId: 'user-id', tenantId: 'tenant-id', createdAt: new Date(), updatedAt: new Date() };

      articleRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createArticle(dto as any, author as any);

      expect(articleRepo.save).toHaveBeenCalled();
      expect(result.id).toBe('article-id');
    });
  });

  // ------------------------------------------------------------------
  // Get Articles
  // ------------------------------------------------------------------
  describe('getArticles', () => {
    it('should return articles for a tenant', async () => {
      const tenantId = 'tenant-id';
      const articles = [
        { id: 'a1', title: 'VPN Guide', tenantId, status: 'published' },
        { id: 'a2', title: 'WiFi Guide', tenantId, status: 'published' },
      ];
      articleRepo.search = jest.fn().mockResolvedValue(articles);

      const result = await service.getArticles({} as any, tenantId);

      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Article by ID
  // ------------------------------------------------------------------
  describe('getArticle', () => {
    it('should return an article by ID', async () => {
      const article = { id: 'article-id', title: 'VPN Guide', tenantId: 'tenant-id', createdAt: new Date(), updatedAt: new Date() };
      articleRepo.findOne = jest.fn().mockResolvedValue(article);

      const result = await service.getArticle('article-id', mockUser);

      expect(articleRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'article-id' },
        relations: ['category', 'author'],
      });
      expect(result.id).toBe('article-id');
    });

    it('should throw NotFoundException if not found', async () => {
      articleRepo.findOne = jest.fn().mockResolvedValue(null);

      await expect(
        service.getArticle('missing-id', mockUser),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ------------------------------------------------------------------
  // Submit Feedback
  // ------------------------------------------------------------------
  describe('submitFeedback', () => {
    it('should submit feedback for an article', async () => {
      const articleId = 'article-id';
      const userId = 'user-id';
      const dto = { helpful: true, comment: 'Great article!' };
      const saved = { id: 'feedback-id', ...dto, articleId, userId };

      feedbackRepo.create = jest.fn().mockReturnValue(saved);
      feedbackRepo.save = jest.fn().mockResolvedValue(saved);
      articleRepo.findOne = jest.fn().mockResolvedValue({ id: articleId });

      const result = await service.submitFeedback(articleId, dto, mockUser);

      expect(feedbackRepo.save).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });
  });
});
