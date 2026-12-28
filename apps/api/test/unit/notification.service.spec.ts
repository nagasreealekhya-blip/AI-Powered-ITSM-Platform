/**
 * Unit tests — NotificationService
 * Tests notification creation, preferences, webhooks, mark as read, digest.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { NotificationService } from '../../src/modules/notifications/services/notification.service';
import { Repository, DataSource } from 'typeorm';
import { Notification } from '../../src/modules/notifications/entities/notification.entity';
import { NotificationPreference } from '../../src/modules/notifications/entities/notification-preference.entity';
import { WebhookEndpoint } from '../../src/modules/notifications/entities/webhook-endpoint.entity';
import { WebhookDelivery } from '../../src/modules/notifications/entities/webhook-delivery.entity';
import { User } from '../../src/modules/auth/entities/user.entity';
import { NotificationChannel, NotificationStatus } from '../../src/modules/notifications/enums';
import { NotFoundException } from '@nestjs/common';

describe('NotificationService', () => {
  let service: NotificationService;
  let notificationRepo: any;
  let preferenceRepo: any;
  let webhookRepo: any;
  let webhookDeliveryRepo: Repository<WebhookDelivery>;

  const mockUser: User = {
    id: 'user-1',
    tenantId: 'tenant-1',
    email: 'tech@corp.com',
    firstName: 'Jordan',
    lastName: 'Reyes',
    fullName: 'Jordan Reyes',
    roles: ['technician'],
    permissions: ['notifications:read', 'notifications:send'],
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
    notificationRepo = {
      create: jest.fn(),
      save: jest.fn(),
      findOne: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
      delete: jest.fn(),
    };

    preferenceRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
    };

    webhookRepo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      delete: jest.fn(),
    };

    webhookDeliveryRepo = {
      save: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationService,
        { provide: 'NotificationRepository', useValue: notificationRepo },
        { provide: 'NotificationPreferenceRepository', useValue: preferenceRepo },
        { provide: 'WebhookEndpointRepository', useValue: webhookRepo },
        { provide: 'WebhookDeliveryRepository', useValue: webhookDeliveryRepo },
        { provide: DataSource, useValue: {} },
      ],
    }).compile();

    service = module.get<NotificationService>(NotificationService);
  });

  describe('createNotification', () => {
    it('should create and send an in-app notification', async () => {
      const dto = {
        userId: 'user-1',
        type: 'ticket_assigned',
        title: 'Ticket assigned',
        message: 'Ticket INC-1001 assigned to you',
        channel: NotificationChannel.IN_APP,
      };

      notificationRepo.create.mockImplementation((input) => input);
      notificationRepo.save.mockResolvedValue({
        id: 'notif-1',
        tenantId: 'tenant-1',
        ...dto,
        status: NotificationStatus.SENT,
        sentAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        isRead: false,
      } as any);

      const result = await service.createNotification(dto);

      expect(result.title).toBe(dto.title);
      expect(result.channel).toBe(NotificationChannel.IN_APP);
      expect(result.isRead).toBe(false);
    });
  });

  describe('notifyUser', () => {
    it('should send notification respecting preferences', async () => {
      preferenceRepo.findOne.mockResolvedValue({
        userId: 'user-1',
        type: 'ticket_assigned',
        emailEnabled: true,
        inAppEnabled: true,
      } as any);

      notificationRepo.create.mockImplementation((input) => input);
      notificationRepo.save.mockResolvedValue({
        id: 'notif-1',
        status: NotificationStatus.SENT,
        sentAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        isRead: false,
      } as any);

      const result = await service.notifyUser(
        'user-1',
        'tenant-1',
        'ticket_assigned',
        'Test',
        'Test message',
        { channels: [NotificationChannel.IN_APP, NotificationChannel.EMAIL] },
      );

      expect(Array.isArray(result)).toBe(true);
    });

    it('should skip email if disabled in preferences', async () => {
      preferenceRepo.findOne.mockResolvedValue({
        userId: 'user-1',
        type: 'ticket_assigned',
        emailEnabled: false,
        inAppEnabled: true,
      } as any);

      notificationRepo.create.mockImplementation((input) => input);
      notificationRepo.save.mockResolvedValue({
        id: 'notif-1',
        status: NotificationStatus.SENT,
        sentAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        isRead: false,
      } as any);

      const result = await service.notifyUser(
        'user-1',
        'tenant-1',
        'ticket_assigned',
        'Test',
        'Test message',
        { channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP] },
      );

      // Should only create 1 notification (in-app, email skipped)
      expect(result.length).toBe(1);
      expect(result[0].channel).toBe(NotificationChannel.IN_APP);
    });
  });

  describe('getUnreadCount', () => {
    it('should return unread notification count', async () => {
      notificationRepo.count.mockResolvedValue(5);

      const result = await service.getUnreadCount('user-1');

      expect(result).toBe(5);
      expect(notificationRepo.count).toHaveBeenCalledWith({
        where: { userId: 'user-1', readAt: null },
      });
    });
  });

  describe('markAsRead', () => {
    it('should mark notifications as read', async () => {
      notificationRepo.update.mockResolvedValue({ affected: 2 });

      const result = await service.markAsRead('user-1', {
        notificationIds: ['notif-1', 'notif-2'],
      });

      expect(result.affected).toBe(2);
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all notifications as read', async () => {
      notificationRepo.update.mockResolvedValue({ affected: 10 });

      const result = await service.markAllAsRead('user-1');

      expect(result.affected).toBe(10);
    });
  });

  describe('getPreferences', () => {
    it('should return default preferences when none exist', async () => {
      preferenceRepo.find.mockResolvedValue([]);
      preferenceRepo.save.mockImplementation((input) => input);

      const result = await service.getPreferences('user-1');

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
    });

    it('should return existing preferences', async () => {
      preferenceRepo.find.mockResolvedValue([
        {
          id: 'pref-1',
          userId: 'user-1',
          type: 'ticket_assigned',
          emailEnabled: true,
          inAppEnabled: true,
          webhookEnabled: false,
          smsEnabled: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const result = await service.getPreferences('user-1');

      expect(result.length).toBe(1);
      expect(result[0].type).toBe('ticket_assigned');
    });
  });

  describe('updatePreference', () => {
    it('should update existing preference', async () => {
      const existing = {
        id: 'pref-1',
        userId: 'user-1',
        type: 'ticket_assigned',
        emailEnabled: true,
        inAppEnabled: true,
        webhookEnabled: false,
        smsEnabled: false,
        save: jest.fn().mockResolvedValue({
          id: 'pref-1',
          userId: 'user-1',
          type: 'ticket_assigned',
          emailEnabled: false,
          inAppEnabled: true,
          webhookEnabled: false,
          smsEnabled: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      };
      preferenceRepo.findOne.mockResolvedValue(existing as any);

      const result = await service.updatePreference(
        'user-1',
        'ticket_assigned',
        { emailEnabled: false },
      );

      expect(result.emailEnabled).toBe(false);
    });

    it('should create preference if none exists', async () => {
      preferenceRepo.findOne.mockResolvedValue(null);
      preferenceRepo.create.mockImplementation((input) => input);
      preferenceRepo.save.mockResolvedValue({
        id: 'pref-1',
        userId: 'user-1',
        type: 'ticket_assigned',
        emailEnabled: false,
        inAppEnabled: true,
        webhookEnabled: false,
        smsEnabled: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const result = await service.updatePreference(
        'user-1',
        'ticket_assigned',
        { emailEnabled: false },
      );

      expect(result.emailEnabled).toBe(false);
    });
  });

  describe('createWebhookEndpoint', () => {
    it('should create a webhook endpoint', async () => {
      webhookRepo.create.mockImplementation((input) => input);
      webhookRepo.save.mockResolvedValue({
        id: 'webhook-1',
        tenantId: 'tenant-1',
        name: 'Test Webhook',
        url: 'https://example.com/webhook',
        events: ['ticket.created'],
        isActive: true,
        failedDeliveries: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const result = await service.createWebhookEndpoint(
        {
          name: 'Test Webhook',
          url: 'https://example.com/webhook',
          events: ['ticket.created'],
        },
        'tenant-1',
      );

      expect(result.name).toBe('Test Webhook');
      expect(result.url).toBe('https://example.com/webhook');
      expect(result.events).toContain('ticket.created');
    });
  });

  describe('getWebhookEndpoints', () => {
    it('should return list of webhook endpoints', async () => {
      webhookRepo.find.mockResolvedValue([
        {
          id: 'webhook-1',
          name: 'Test Webhook',
          url: 'https://example.com/webhook',
          events: ['ticket.created'],
          isActive: true,
          failedDeliveries: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const result = await service.getWebhookEndpoints('tenant-1');

      expect(result.length).toBe(1);
      expect(result[0].name).toBe('Test Webhook');
    });
  });

  describe('deleteWebhookEndpoint', () => {
    it('should delete a webhook endpoint', async () => {
      webhookRepo.delete.mockResolvedValue({ affected: 1 });

      const result = await service.deleteWebhookEndpoint('webhook-1', 'tenant-1');

      expect(result.success).toBe(true);
    });

    it('should throw NotFoundException for missing webhook', async () => {
      webhookRepo.delete.mockResolvedValue({ affected: 0 });

      await expect(
        service.deleteWebhookEndpoint('missing', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('sendWebhookToEndpoints', () => {
    it('should send webhook to subscribed endpoints', async () => {
      webhookRepo.findByTenantAndEvent.mockResolvedValue([
        {
          id: 'webhook-1',
          url: 'https://example.com/webhook',
          events: ['ticket.created'],
        },
      ]);
      webhookDeliveryRepo.save.mockResolvedValue({});

      const result = await service.sendWebhookToEndpoints(
        'tenant-1',
        'ticket.created',
        { ticketNumber: 'INC-1001' },
      );

      expect(result.sent).toBe(1);
      expect(result.failed).toBe(0);
    });
  });

  describe('sendWeeklyDigest', () => {
    it('should send weekly digest when notifications exist', async () => {
      preferenceRepo.findOne.mockResolvedValue({
        userId: 'user-1',
        type: 'weekly_digest',
        emailEnabled: true,
        inAppEnabled: true,
      } as any);

      notificationRepo.find.mockResolvedValue([
        { id: 'n1', createdAt: new Date() },
        { id: 'n2', createdAt: new Date() },
      ]);

      notificationRepo.create.mockImplementation((input) => input);
      notificationRepo.save.mockResolvedValue({} as any);

      const result = await service.sendWeeklyDigest('user-1', 'tenant-1');

      expect(result.success).toBe(true);
    });

    it('should skip digest if no notifications', async () => {
      preferenceRepo.findOne.mockResolvedValue({
        userId: 'user-1',
        type: 'weekly_digest',
        emailEnabled: true,
        inAppEnabled: true,
      } as any);

      notificationRepo.find.mockResolvedValue([]);

      const result = await service.sendWeeklyDigest('user-1', 'tenant-1');

      expect(result.success).toBe(true);
    });
  });
});
