/**
 * Notification Service Unit Tests
 * Covers notification CRUD, preferences, webhooks, mark-as-read.
 */
import { NotificationService } from '../../modules/notifications/services/notification.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { NotificationChannel, NotificationStatus } from '../../modules/notifications/enums';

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
    markAsRead: jest.fn(overrides.markAsRead ?? jest.fn().mockResolvedValue({ affected: 0 })),
    createQueryBuilder: jest.fn(overrides.createQueryBuilder),
    ...overrides,
  } as any;
}

describe('NotificationService', () => {
  let service: NotificationService;
  let notificationRepo: any;
  let preferenceRepo: any;
  let webhookRepo: any;
  let webhookDeliveryRepo: any;
  let userRepo: any;
  let dataSource: any;

  beforeEach(() => {
    jest.clearAllMocks();

    notificationRepo = mockRepo();
    preferenceRepo = mockRepo();
    webhookRepo = mockRepo();
    webhookDeliveryRepo = mockRepo();
    userRepo = mockRepo({
      findOne: jest.fn().mockResolvedValue({ id: 'user-id', tenantId: 'tenant-id' }),
    });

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

    service = new NotificationService(
      notificationRepo,
      preferenceRepo,
      webhookRepo,
      webhookDeliveryRepo,
      userRepo,
      dataSource
    ) as any;
  });

  // ------------------------------------------------------------------
  // Create Notification
  // ------------------------------------------------------------------
  describe('createNotification', () => {
    it('should create and return a notification', async () => {
      const dto = {
        userId: 'user-id',
        type: 'ticket_assigned',
        title: 'Ticket assigned',
        message: 'You have been assigned a ticket',
        channel: 'in_app',
      } as any;
      const saved = { id: 'notif-1', ...dto, status: 'unread', createdAt: new Date() };
      notificationRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createNotification(dto, 'tenant-id');

      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'user-id', tenantId: 'tenant-id' },
        select: ['id'],
      });
      expect(notificationRepo.save).toHaveBeenCalled();
      expect(result.id).toBe('notif-1');
    });

    it('should fail closed when the target user belongs to another tenant', async () => {
      userRepo.findOne = jest.fn().mockResolvedValue(null);
      const dto = {
        userId: 'other-tenant-user',
        type: 'ticket_assigned',
        title: 'Ticket assigned',
        message: 'You have been assigned a ticket',
        channel: 'in_app',
      } as any;

      await expect(service.createNotification(dto, 'tenant-id')).rejects.toThrow(NotFoundException);
      expect(notificationRepo.save).not.toHaveBeenCalled();
    });

    it('should mark as sent for in-app channel', async () => {
      const dto = {
        userId: 'user-id',
        type: 'ticket_assigned',
        title: 'Test',
        message: 'Test message',
        channel: 'in_app',
      } as any;
      const saved = { id: 'notif-1', ...dto, status: 'pending', createdAt: new Date() };
      notificationRepo.save = jest.fn().mockResolvedValue(saved);
      notificationRepo.update = jest.fn().mockResolvedValue({});

      await service.createNotification(dto, 'tenant-id');

      expect(notificationRepo.update).toHaveBeenCalledWith('notif-1', {
        status: NotificationStatus.SENT,
        sentAt: expect.any(Date),
      });
    });
  });

  // ------------------------------------------------------------------
  // Get Notifications
  // ------------------------------------------------------------------
  describe('getNotifications', () => {
    it('should return notifications for a user', async () => {
      const notifications = [
        { id: 'n1', title: 'Ticket assigned', userId: 'user-id', isRead: false },
        { id: 'n2', title: 'SLA breached', userId: 'user-id', isRead: true },
      ];
      notificationRepo.findByUser = jest.fn().mockResolvedValue(notifications);

      const result = await service.getNotifications('user-id', 'tenant-id', {} as any);

      expect(notificationRepo.findByUser).toHaveBeenCalledWith('user-id', 'tenant-id', {
        page: 1,
        limit: 20,
        unreadOnly: undefined,
        type: undefined,
      });
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Unread Count
  // ------------------------------------------------------------------
  describe('getUnreadCount', () => {
    it('should return unread count', async () => {
      notificationRepo.getUnreadCount = jest.fn().mockResolvedValue(3);

      const result = await service.getUnreadCount('user-id', 'tenant-id');

      expect(notificationRepo.getUnreadCount).toHaveBeenCalledWith('user-id', 'tenant-id');
      expect(result).toBe(3);
    });
  });

  // ------------------------------------------------------------------
  // Mark as Read
  // ------------------------------------------------------------------
  describe('markAsRead', () => {
    it('should mark notifications as read', async () => {
      notificationRepo.markAsRead = jest.fn().mockResolvedValue({ affected: 2 });

      const result = await service.markAsRead('user-id', 'tenant-id', {
        notificationIds: ['n1', 'n2'],
      } as any);

      expect(notificationRepo.markAsRead).toHaveBeenCalledWith('user-id', 'tenant-id', [
        'n1',
        'n2',
      ]);
      expect(result.affected).toBe(2);
    });
  });

  // ------------------------------------------------------------------
  // Get Preferences
  // ------------------------------------------------------------------
  describe('getPreferences', () => {
    it('should return preferences for a user', async () => {
      const preferences = [
        {
          id: 'p1',
          userId: 'user-id',
          type: 'ticket_assigned',
          emailEnabled: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'p2',
          userId: 'user-id',
          type: 'ticket_assigned',
          emailEnabled: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      preferenceRepo.findByUser = jest.fn().mockResolvedValue(preferences);

      const result = await service.getPreferences('user-id', 'tenant-id');

      expect(preferenceRepo.findByUser).toHaveBeenCalledWith('user-id', 'tenant-id');
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Update Preference
  // ------------------------------------------------------------------
  describe('updatePreference', () => {
    it('should update notification preference', async () => {
      const preference = {
        id: 'p1',
        userId: 'user-id',
        type: 'ticket_assigned',
        emailEnabled: true,
        inAppEnabled: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      preferenceRepo.findByUserAndType = jest.fn().mockResolvedValue(preference);
      preferenceRepo.save = jest.fn().mockResolvedValue(preference);

      const result = await service.updatePreference('user-id', 'tenant-id', 'ticket_assigned', {
        emailEnabled: false,
      } as any);

      expect(preferenceRepo.findByUserAndType).toHaveBeenCalledWith(
        'user-id',
        'ticket_assigned',
        'tenant-id'
      );
      expect(preferenceRepo.save).toHaveBeenCalled();
      expect(result.emailEnabled).toBe(false);
    });
  });

  // ------------------------------------------------------------------
  // Create Webhook Endpoint
  // ------------------------------------------------------------------
  describe('createWebhookEndpoint', () => {
    it('should create a webhook endpoint', async () => {
      const dto = {
        name: 'Webhook 1',
        url: 'https://example.com/webhook',
        events: ['ticket_assigned'],
        tenantId: 'tenant-id',
      } as any;
      const saved = { id: 'w1', ...dto, createdAt: new Date(), updatedAt: new Date() };
      webhookRepo.create = jest.fn().mockReturnValue(saved);
      webhookRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createWebhookEndpoint(dto, 'tenant-id');

      expect(webhookRepo.create).toHaveBeenCalledWith({
        ...dto,
        tenantId: 'tenant-id',
      });
      expect(result.id).toBe('w1');
    });
  });

  // ------------------------------------------------------------------
  // Get Webhook Endpoints
  // ------------------------------------------------------------------
  describe('getWebhookEndpoints', () => {
    it('should return webhook endpoints for a tenant', async () => {
      const endpoints = [
        {
          id: 'w1',
          name: 'Webhook 1',
          tenantId: 'tenant-id',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'w2',
          name: 'Webhook 2',
          tenantId: 'tenant-id',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      webhookRepo.findByTenant = jest.fn().mockResolvedValue(endpoints);

      const result = await service.getWebhookEndpoints('tenant-id');

      expect(webhookRepo.findByTenant).toHaveBeenCalledWith('tenant-id');
      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Delete Webhook Endpoint
  // ------------------------------------------------------------------
  describe('deleteWebhookEndpoint', () => {
    it('should delete a webhook endpoint', async () => {
      webhookRepo.delete = jest.fn().mockResolvedValue({ affected: 1 });

      const result = await service.deleteWebhookEndpoint('w1', 'tenant-id');

      expect(webhookRepo.delete).toHaveBeenCalledWith({ id: 'w1', tenantId: 'tenant-id' });
      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException when endpoint not found', async () => {
      webhookRepo.delete = jest.fn().mockResolvedValue({ affected: 0 });

      await expect(service.deleteWebhookEndpoint('missing-id', 'tenant-id')).rejects.toThrow(
        NotFoundException
      );
    });
  });
});
