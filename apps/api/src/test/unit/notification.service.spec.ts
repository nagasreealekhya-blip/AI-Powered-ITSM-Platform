/**
 * Notification Service Unit Tests
 * Covers notification CRUD, preferences, webhooks, and mark-as-read.
 */
import { NotificationService } from '../../modules/notifications/services/notification.service';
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
  let userRepo: any;
  let dataSource: any;

  beforeEach(() => {
    jest.clearAllMocks();

    notificationRepo = mockRepo();
    preferenceRepo = mockRepo();
    webhookRepo = mockRepo();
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

    service = new NotificationService(
      notificationRepo,
      preferenceRepo,
      webhookRepo,
      userRepo,
      dataSource,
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
      };
      const saved = { id: 'notif-id', ...dto, status: 'unread', createdAt: new Date() };

      notificationRepo.create = jest.fn().mockReturnValue(saved);
      notificationRepo.save = jest.fn().mockResolvedValue(saved);

      const result = await service.createNotification(dto as any);

      expect(notificationRepo.save).toHaveBeenCalled();
      expect(result.id).toBe('notif-id');
    });
  });

  // ------------------------------------------------------------------
  // Get Notifications
  // ------------------------------------------------------------------
  describe('getNotifications', () => {
    it('should return notifications for a user', async () => {
      const userId = 'user-id';
      const notifications = [
        { id: 'n1', title: 'Ticket assigned', userId, isRead: false },
        { id: 'n2', title: 'SLA breached', userId, isRead: true },
      ];
      notificationRepo.findByUser = jest.fn().mockResolvedValue(notifications);

      const result = await service.getNotifications(userId, {} as any);

      expect(result).toHaveLength(2);
    });
  });

  // ------------------------------------------------------------------
  // Mark as Read
  // ------------------------------------------------------------------
  describe('markAsRead', () => {
    it('should mark notifications as read', async () => {
      const userId = 'user-id';
      const notificationIds = ['n1', 'n2'];

      notificationRepo.markAsRead = jest.fn().mockResolvedValue({ affected: 2 });

      const result = await service.markAsRead(userId, {
        notificationIds,
      });

      expect(notificationRepo.markAsRead).toHaveBeenCalled();
      expect(result.affected).toBe(2);
    });
  });
});
