/**
 * Unit tests — KBService
 * Tests article CRUD, search, feedback, categories, AI generation from ticket.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { KBService } from '../../src/modules/kb/services/kb.service';
import { Repository, DataSource } from 'typeorm';
import { KBArticle } from '../../src/modules/kb/entities/kb-article.entity';
import { KBFeedback } from '../../src/modules/kb/entities/kb-feedback.entity';
import { KBCategory } from '../../src/modules/kb/entities/kb-category.entity';
import { Ticket } from '../../src/modules/incidents/entities/ticket.entity';
import { User } from '../../src/modules/auth/entities/user.entity';
import { KBArticleStatus } from '../../src/modules/kb/enums/kb-article-status.enum';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';

describe('KBService', () => {
  let service: KBService;
  let articleRepo: any;
  let feedbackRepo: Repository<KBFeedback>;
  let categoryRepo: any;
  let ticketRepo: Repository<Ticket>;
  let userRepo: Repository<User>;

  const mockUser: User = {
    id: 'user-1',
    tenantId: 'tenant-1',
    email: 'tech@corp.com',
    firstName: 'Jordan',
    lastName: 'Reyes',
    fullName: 'Jordan Reyes',
    roles: ['technician'],
    permissions: ['kb:manage', 'kb:read'],
    isActive: true,
    mfaEnabled: false,
    passwordHash: 'hash',
    phone: undefined,
    isVerified: true,
    mfaSecret: undefined,
    ssoProvider: undefined,
    ssoSubjectId: undefined,
    lastLoginAt: undefined,
    failedLoginAttempts: 0,
    lockedUntil: undefined,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: undefined,
  };

  beforeEach(async () => {
    articleRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
      increment: jest.fn(),
      search: jest.fn().mockResolvedValue({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } }),
      getMostViewed: jest.fn().mockResolvedValue([]),
    };

    feedbackRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
    };

    categoryRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      findByTenant: jest.fn().mockResolvedValue([]),
    };

    ticketRepo = { findOne: jest.fn() };
    userRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KBService,
        { provide: 'KBArticleRepository', useValue: articleRepo },
        { provide: 'KBFeedbackRepository', useValue: feedbackRepo },
        { provide: 'KBCategoryRepository', useValue: categoryRepo },
        { provide: 'TicketRepository', useValue: ticketRepo },
        { provide: 'UserRepository', useValue: userRepo },
        { provide: DataSource, useValue: { createQueryRunner: jest.fn() } },
      ],
    }).compile();

    service = module.get<KBService>(KBService);
  });

  describe('createArticle', () => {
    it('should create an article with auto-generated slug', async () => {
      const dto = {
        title: 'How to reset VPN password',
        content: 'Step 1: Open VPN client...',
        categoryId: undefined,
        tags: ['vpn', 'password'],
        status: KBArticleStatus.DRAFT,
        aiGenerated: false,
      };

      articleRepo.create.mockImplementation((input) => input);
      articleRepo.save.mockResolvedValue({
        id: 'article-1',
        tenantId: 'tenant-1',
        slug: 'how-to-reset-vpn-password',
        ...dto,
        viewCount: 0,
        helpfulCount: 0,
        notHelpfulCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.createArticle(dto, mockUser);

      expect(result.title).toBe(dto.title);
      expect(result.slug).toBe('how-to-reset-vpn-password');
      expect(result.aiGenerated).toBe(false);
    });
  });

  describe('getArticles', () => {
    it('should return paginated articles', async () => {
      articleRepo.search.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });

      const result = await service.getArticles(
        { page: 1, limit: 20 },
        'tenant-1',
      );

      expect(result.meta.total).toBe(0);
    });
  });

  describe('getArticle', () => {
    it('should return article and increment view count', async () => {
      const article = {
        id: 'article-1',
        title: 'Test Article',
        status: KBArticleStatus.PUBLISHED,
        authorId: mockUser.id,
        publishedAt: new Date(),
      };
      articleRepo.findOne.mockResolvedValue(article as any);
      articleRepo.increment.mockResolvedValue({});

      const result = await service.getArticle('article-1', mockUser);

      expect(result.id).toBe('article-1');
      expect(articleRepo.increment).toHaveBeenCalledWith({ id: 'article-1' }, 'viewCount', 1);
    });

    it('should throw ForbiddenException for unpublished article by non-author', async () => {
      const article = {
        id: 'article-1',
        status: KBArticleStatus.DRAFT,
        authorId: 'other-user',
      };
      articleRepo.findOne.mockResolvedValue(article as any);

      await expect(
        service.getArticle('article-1', mockUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('updateArticle', () => {
    it('should update an article by its author', async () => {
      const article = {
        id: 'article-1',
        authorId: mockUser.id,
        title: 'Old Title',
      };
      articleRepo.findOne.mockResolvedValue(article as any);
      articleRepo.save.mockResolvedValue({ ...article, title: 'New Title' });

      const result = await service.updateArticle(
        'article-1',
        { title: 'New Title' },
        mockUser,
      );

      expect(articleRepo.save).toHaveBeenCalled();
    });

    it('should throw ForbiddenException for non-author', async () => {
      const article = {
        id: 'article-1',
        authorId: 'other-user',
      };
      articleRepo.findOne.mockResolvedValue(article as any);

      await expect(
        service.updateArticle('article-1', { title: 'New' }, mockUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('submitFeedback', () => {
    it('should record helpful feedback and update counts', async () => {
      const article = {
        id: 'article-1',
        helpfulCount: 0,
        notHelpfulCount: 0,
      };
      articleRepo.findOne.mockResolvedValue(article as any);
      feedbackRepo.findOne.mockResolvedValue(null);
      feedbackRepo.save.mockResolvedValue({});
      articleRepo.save.mockResolvedValue({ ...article, helpfulCount: 1 });

      const result = await service.submitFeedback(
        'article-1',
        { helpful: true },
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(result.helpfulnessScore).toBe(1);
    });

    it('should update existing feedback', async () => {
      const article = {
        id: 'article-1',
        helpfulCount: 1,
        notHelpfulCount: 0,
      };
      articleRepo.findOne.mockResolvedValue(article as any);
      feedbackRepo.findOne.mockResolvedValue({
        id: 'feedback-1',
        helpful: true,
      });
      feedbackRepo.save.mockResolvedValue({});
      articleRepo.save.mockResolvedValue({ ...article, helpfulCount: 0, notHelpfulCount: 1 });

      const result = await service.submitFeedback(
        'article-1',
        { helpful: false },
        mockUser,
      );

      expect(result.success).toBe(true);
      expect(result.helpfulnessScore).toBe(0);
    });
  });

  describe('generateArticleFromTicket', () => {
    it('should generate a draft article from a resolved ticket', async () => {
      const ticket = {
        id: 'ticket-1',
        ticketNumber: 'INC-1001',
        title: 'Email not working',
        description: 'Cannot send email',
        status: 'resolved',
        categoryId: 'cat-1',
        source: 'portal',
      };
      ticketRepo.findOne.mockResolvedValue(ticket as any);
      articleRepo.create.mockImplementation((input) => input);
      articleRepo.save.mockResolvedValue({
        id: 'article-1',
        title: 'KB: Email not working',
        status: KBArticleStatus.DRAFT,
        aiGenerated: true,
        aiSourceTicketId: 'ticket-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.generateArticleFromTicket(
        { ticketId: 'ticket-1' },
        mockUser,
      );

      expect(result.aiGenerated).toBe(true);
      expect(result.aiSourceTicketId).toBe('ticket-1');
      expect(result.status).toBe(KBArticleStatus.DRAFT);
    });

    it('should throw if ticket is not resolved', async () => {
      const ticket = {
        id: 'ticket-1',
        status: 'new',
      };
      ticketRepo.findOne.mockResolvedValue(ticket as any);

      await expect(
        service.generateArticleFromTicket({ ticketId: 'ticket-1' }, mockUser),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('createCategory', () => {
    it('should create a category with slug', async () => {
      const dto = {
        name: 'Email & Collaboration',
        description: 'Email articles',
      };

      categoryRepo.create.mockImplementation((input) => input);
      categoryRepo.save.mockResolvedValue({
        id: 'cat-1',
        tenantId: 'tenant-1',
        slug: 'email-collaboration',
        ...dto,
        sortOrder: 0,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.createCategory(dto, 'tenant-1');

      expect(result.name).toBe(dto.name);
      expect(result.slug).toBe('email-collaboration');
    });
  });

  describe('getDashboardStats', () => {
    it('should return most viewed articles', async () => {
      articleRepo.getMostViewed.mockResolvedValue([]);

      const result = await service.getMostViewed('tenant-1', 10);

      expect(Array.isArray(result)).toBe(true);
    });
  });
});
