/**
 * Notifications Controller Unit Tests
 */
import { NotificationsController } from '../../modules/notifications/notifications.controller';
import { NotificationService } from '../../modules/notifications/services/notification.service';
import { User } from '../../modules/auth/entities/user.entity';

describe('NotificationsController', () => {
  let controller: NotificationsController;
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
    roles: [{ name: 'requester', key: 'requester' }],
  } as any;

  beforeEach(() => {
    mockService = {
      createNotification: jest.fn().mockResolvedValue({ id: 'n1' }),
      getNotifications: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      getUnreadCount: jest.fn().mockResolvedValue(0),
      markAsRead: jest.fn().mockResolvedValue({ affected: 1 }),
      markAllAsRead: jest.fn().mockResolvedValue({ affected: 0 }),
      getPreferences: jest.fn().mockResolvedValue([]),
      updatePreference: jest.fn().mockResolvedValue({ id: 'p1' }),
      createWebhookEndpoint: jest.fn().mockResolvedValue({ id: 'w1' }),
      getWebhookEndpoints: jest.fn().mockResolvedValue([]),
      deleteWebhookEndpoint: jest.fn().mockResolvedValue({ success: true }),
    };
    controller = new NotificationsController(mockService);
  });

  describe('create', () => {
    it('should create a notification', async () => {
      const dto = { userId: 'u1', type: 'ticket_assigned', title: 'Test', message: 'msg' } as any;
      const result = await controller.create(dto, mockUser);
      expect(mockService.createNotification).toHaveBeenCalledWith(dto, 'tenant-id');
      expect(result.id).toBe('n1');
    });
  });

  describe('list', () => {
    it('should list notifications', async () => {
      const result = await controller.list({}, mockUser);
      expect(mockService.getNotifications).toHaveBeenCalled();
      expect(result).toEqual({ data: [], total: 0 });
    });
  });

  describe('getUnreadCount', () => {
    it('should get unread count', async () => {
      const result = await controller.getUnreadCount(mockUser);
      expect(mockService.getUnreadCount).toHaveBeenCalledWith('user-id', 'tenant-id');
      expect(result.count).toBe(0);
    });
  });

  describe('markAsRead', () => {
    it('should mark notifications as read', async () => {
      const dto = { notificationIds: ['n1', 'n2'] } as any;
      const result = await controller.markAsRead(dto, mockUser);
      expect(mockService.markAsRead).toHaveBeenCalledWith('user-id', 'tenant-id', dto);
      expect(result.affected).toBe(1);
    });
  });

  describe('getPreferences', () => {
    it('should get notification preferences', async () => {
      const result = await controller.getPreferences(mockUser);
      expect(mockService.getPreferences).toHaveBeenCalledWith('user-id', 'tenant-id');
      expect(result).toEqual([]);
    });
  });
});
