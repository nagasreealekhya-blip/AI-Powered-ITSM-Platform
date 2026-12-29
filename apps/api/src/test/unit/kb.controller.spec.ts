/**
 * KB Controller Unit Tests
 */
import { KbController } from '../../modules/kb/kb.controller';
import { KBService } from '../../modules/kb/services/kb.service';
import { User } from '../../modules/auth/entities/user.entity';

describe('KbController', () => {
  let controller: KbController;
  let mockService: any;

  const mockUser: User = {
    id: 'user-id',
    email: 'user@acme.com',
    tenantId: 'tenant-id',
    fullName: 'Test User',
    passwordHash: '',
    isActive: true,
    mfaEnabled: false,
    failedLoginAttempts: 0,
    lockedUntil: null,
    roles: [{ name: 'admin', key: 'admin' }],
  } as any;

  beforeEach(() => {
    mockService = {
      createArticle: jest.fn().mockResolvedValue({ id: 'a1' }),
      getArticles: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getArticle: jest.fn().mockResolvedValue({ id: 'a1' }),
      updateArticle: jest.fn().mockResolvedValue({ id: 'a1' }),
      deleteArticle: jest.fn().mockResolvedValue({ success: true }),
      submitFeedback: jest.fn().mockResolvedValue({ success: true, helpfulnessScore: 1 }),
      generateArticleFromTicket: jest.fn().mockResolvedValue({ id: 'a2' }),
    };
    controller = new KbController(mockService);
  });

  describe('createArticle', () => {
    it('should create a KB article', async () => {
      const dto = { title: 'VPN Guide', content: 'Content', categoryId: 'c1' };
      const result = await controller.createArticle(dto, mockUser);
      expect(mockService.createArticle).toHaveBeenCalledWith(dto, mockUser);
      expect(result.id).toBe('a1');
    });
  });

  describe('getArticles', () => {
    it('should list articles', async () => {
      const result = await controller.getArticles({} as any, mockUser);
      expect(mockService.getArticles).toHaveBeenCalled();
      expect(result).toEqual({ data: [], total: 0 });
    });
  });

  describe('getArticle', () => {
    it('should get article by ID', async () => {
      const result = await controller.getArticle('a1', mockUser);
      expect(mockService.getArticle).toHaveBeenCalledWith('a1', mockUser);
      expect(result.id).toBe('a1');
    });
  });

  describe('submitFeedback', () => {
    it('should submit feedback', async () => {
      const dto = { helpful: true, comment: 'Great' };
      const result = await controller.submitFeedback('a1', dto, mockUser);
      expect(mockService.submitFeedback).toHaveBeenCalledWith('a1', dto, mockUser);
      expect(result.success).toBe(true);
    });
  });

  describe('generateArticleFromTicket', () => {
    it('should generate KB article from ticket', async () => {
      const dto = { ticketId: 't1', titleOverride: 'Custom Title' };
      const result = await controller.generateArticleFromTicket(dto, mockUser);
      expect(mockService.generateArticleFromTicket).toHaveBeenCalledWith(dto, mockUser);
      expect(result.id).toBe('a2');
    });
  });
});
