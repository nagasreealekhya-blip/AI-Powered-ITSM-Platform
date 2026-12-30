/**
 * NotificationRepository — custom query methods for notifications.
 * Tenant-scoped queries with unread count, pagination, and filtering.
 */
import { Repository, EntityRepository, In, IsNull } from 'typeorm';
import { Notification } from '../entities/notification.entity';

@EntityRepository(Notification)
export class NotificationRepository extends Repository<Notification> {
  /**
   * Find notifications for a user with filtering and pagination.
   */
  async findByUser(
    userId: string,
    tenantId: string,
    {
      page = 1,
      limit = 20,
      unreadOnly,
      type,
    }: {
      page?: number;
      limit?: number;
      unreadOnly?: boolean;
      type?: string;
    }
  ) {
    const query = this.createQueryBuilder('notification')
      .where('notification.userId = :userId', { userId })
      .andWhere('notification.tenantId = :tenantId', { tenantId })
      .andWhere('notification.deletedAt IS NULL');

    if (unreadOnly) {
      query.andWhere('notification.readAt IS NULL');
    }

    if (type) {
      query.andWhere('notification.type = :type', { type });
    }

    query.orderBy('notification.createdAt', 'DESC');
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
   * Get unread notification count for a user.
   */
  async getUnreadCount(userId: string, tenantId: string): Promise<number> {
    return this.count({
      where: { userId, tenantId, readAt: IsNull() },
    });
  }

  /**
   * Mark multiple notifications as read.
   */
  async markAsRead(
    userId: string,
    tenantId: string,
    notificationIds: string[]
  ): Promise<{ affected: number }> {
    const result = await this.update(
      {
        userId,
        tenantId,
        id: In(notificationIds),
        readAt: IsNull(),
      },
      { readAt: new Date() }
    );
    return { affected: result.affected ?? 0 };
  }

  /**
   * Mark all notifications as read for a user.
   */
  async markAllAsRead(userId: string, tenantId: string): Promise<{ affected: number }> {
    const result = await this.update(
      { userId, tenantId, readAt: IsNull() },
      { readAt: new Date() }
    );
    return { affected: result.affected ?? 0 };
  }

  /**
   * Find pending notifications for retry.
   */
  async findPending(limit: number = 50): Promise<Notification[]> {
    return this.find({
      where: { status: 'pending' },
      order: { createdAt: 'ASC' },
      take: limit,
    });
  }

  /**
   * Find failed notifications for retry.
   */
  async findFailed(limit: number = 50): Promise<Notification[]> {
    return this.find({
      where: { status: 'failed' },
      order: { updatedAt: 'ASC' },
      take: limit,
    });
  }
}
