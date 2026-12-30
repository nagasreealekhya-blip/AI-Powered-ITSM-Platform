/**
 * NotificationService — notification business logic.
 * Handles email, in-app, webhook notifications, preferences, and digests.
 */
import { BadRequestException, Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, MoreThan } from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Notification } from '../entities/notification.entity';
import { NotificationPreference } from '../entities/notification-preference.entity';
import { WebhookEndpoint } from '../entities/webhook-endpoint.entity';
import { WebhookDelivery } from '../entities/webhook-delivery.entity';
import { NotificationRepository } from '../repositories/notification.repository';
import { NotificationPreferenceRepository } from '../repositories/notification-preference.repository';
import { WebhookEndpointRepository } from '../repositories/webhook-endpoint.repository';
import { CreateNotificationDto } from '../dto/create-notification.dto';
import { NotificationResponseDto } from '../dto/notification-response.dto';
import {
  NotificationPreferenceResponseDto,
  UpdateNotificationPreferenceDto,
} from '../dto/notification-preference.dto';
import { CreateWebhookEndpointDto, WebhookEndpointResponseDto } from '../dto/webhook-endpoint.dto';
import { MarkReadDto } from '../dto/mark-read.dto';
import { NotificationType, NotificationChannel, NotificationStatus } from '../enums';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepo: NotificationRepository,
    @InjectRepository(NotificationPreference)
    private readonly preferenceRepo: NotificationPreferenceRepository,
    @InjectRepository(WebhookEndpoint)
    private readonly webhookRepo: WebhookEndpointRepository,
    @InjectRepository(WebhookDelivery)
    private readonly webhookDeliveryRepo: Repository<WebhookDelivery>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource
  ) {}

  // ------------------------------------------------------------------
  // Create Notification
  // ------------------------------------------------------------------
  async createNotification(
    dto: CreateNotificationDto,
    tenantId: string
  ): Promise<NotificationResponseDto> {
    await this.assertUserInTenant(dto.userId, tenantId);
    return this.persistNotification(dto, tenantId);
  }

  private async assertUserInTenant(userId: string, tenantId: string): Promise<void> {
    if (!tenantId) {
      throw new BadRequestException('Tenant context is required');
    }
    const targetUser = await this.userRepo.findOne({
      where: { id: userId, tenantId },
      select: ['id'],
    });
    if (!targetUser || targetUser.id !== userId) {
      throw new NotFoundException('User not found');
    }
  }

  private async persistNotification(
    dto: CreateNotificationDto,
    tenantId: string
  ): Promise<NotificationResponseDto> {
    const notification = new Notification();
    notification.tenantId = tenantId;
    notification.userId = dto.userId;
    notification.type = dto.type;
    notification.title = dto.title;
    notification.message = dto.message;
    notification.channel = dto.channel ?? NotificationChannel.IN_APP;
    notification.status = NotificationStatus.PENDING;
    notification.entityType = dto.entityType ?? undefined;
    notification.entityId = dto.entityId ?? undefined;
    notification.metadata = dto.metadata ?? {};
    notification.retryCount = 0;

    const saved = await this.notificationRepo.save(notification);

    // Send based on channel
    if (dto.channel === NotificationChannel.EMAIL) {
      await this.sendEmail(saved);
    } else {
      // In-app and webhook — already stored or handled separately
      await this.markSent(saved.id);
    }

    return this.mapToResponse(saved);
  }

  // ------------------------------------------------------------------
  // Send Notification to User (respects preferences)
  // ------------------------------------------------------------------
  async notifyUser(
    userId: string,
    tenantId: string,
    type: string,
    title: string,
    message: string,
    options: {
      entityType?: string;
      entityId?: string;
      metadata?: Record<string, unknown>;
      channels?: NotificationChannel[];
    } = {}
  ): Promise<NotificationResponseDto[]> {
    await this.assertUserInTenant(userId, tenantId);

    // Get user preferences
    const preferences = await this.preferenceRepo.findByUserAndType(userId, type, tenantId);

    const channels = options.channels ?? [NotificationChannel.IN_APP, NotificationChannel.EMAIL];

    const sentNotifications: NotificationResponseDto[] = [];

    for (const channel of channels) {
      // Check preference
      if (channel === NotificationChannel.EMAIL && preferences?.emailEnabled === false) {
        continue;
      }
      if (channel === NotificationChannel.IN_APP && preferences?.inAppEnabled === false) {
        continue;
      }
      if (channel === NotificationChannel.WEBHOOK && preferences?.webhookEnabled === false) {
        continue;
      }

      const notification = await this.persistNotification(
        {
          userId,
          type,
          title,
          message,
          channel,
          entityType: options.entityType,
          entityId: options.entityId,
          metadata: options.metadata,
        } as CreateNotificationDto,
        tenantId
      );

      sentNotifications.push(notification);
    }

    return sentNotifications;
  }

  // ------------------------------------------------------------------
  // Get Notifications for User
  // ------------------------------------------------------------------
  async getNotifications(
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
    return this.notificationRepo.findByUser(userId, tenantId, {
      page,
      limit,
      unreadOnly,
      type,
    });
  }

  // ------------------------------------------------------------------
  // Get Unread Count
  // ------------------------------------------------------------------
  async getUnreadCount(userId: string, tenantId: string): Promise<number> {
    return this.notificationRepo.getUnreadCount(userId, tenantId);
  }

  // ------------------------------------------------------------------
  // Mark as Read
  // ------------------------------------------------------------------
  async markAsRead(
    userId: string,
    tenantId: string,
    dto: MarkReadDto
  ): Promise<{ affected: number }> {
    return this.notificationRepo.markAsRead(userId, tenantId, dto.notificationIds);
  }

  // ------------------------------------------------------------------
  // Mark All as Read
  // ------------------------------------------------------------------
  async markAllAsRead(userId: string, tenantId: string): Promise<{ affected: number }> {
    return this.notificationRepo.markAllAsRead(userId, tenantId);
  }

  // ------------------------------------------------------------------
  // Notification Preferences
  // ------------------------------------------------------------------
  async getPreferences(
    userId: string,
    tenantId: string
  ): Promise<NotificationPreferenceResponseDto[]> {
    let preferences = await this.preferenceRepo.findByUser(userId, tenantId);

    // Create default preferences if none exist
    if (preferences.length === 0) {
      const defaultTypes = [
        NotificationType.TICKET_ASSIGNED,
        NotificationType.TICKET_STATUS_CHANGED,
        NotificationType.TICKET_COMMENT_ADDED,
        NotificationType.TICKET_SLA_BREACH,
        NotificationType.SERVICE_REQUEST_APPROVED,
        NotificationType.SERVICE_REQUEST_REJECTED,
        NotificationType.CHANGE_REQUEST_APPROVED,
        NotificationType.CHANGE_REQUEST_REJECTED,
        NotificationType.WEEKLY_DIGEST,
      ];

      preferences = await Promise.all(
        defaultTypes.map((type) =>
          this.preferenceRepo.save({
            userId,
            tenantId,
            type,
            emailEnabled: true,
            inAppEnabled: true,
            webhookEnabled: false,
            smsEnabled: false,
          })
        )
      );
    }

    return preferences.map((p) => this.mapPreferenceToResponse(p));
  }

  async updatePreference(
    userId: string,
    tenantId: string,
    type: string,
    dto: UpdateNotificationPreferenceDto
  ): Promise<NotificationPreferenceResponseDto> {
    let preference = await this.preferenceRepo.findByUserAndType(userId, type, tenantId);

    if (!preference) {
      preference = this.preferenceRepo.create({
        userId,
        tenantId,
        type,
        emailEnabled: true,
        inAppEnabled: true,
        webhookEnabled: false,
        smsEnabled: false,
      });
    }

    if (dto.emailEnabled !== undefined) preference.emailEnabled = dto.emailEnabled;
    if (dto.inAppEnabled !== undefined) preference.inAppEnabled = dto.inAppEnabled;
    if (dto.webhookEnabled !== undefined) preference.webhookEnabled = dto.webhookEnabled;
    if (dto.smsEnabled !== undefined) preference.smsEnabled = dto.smsEnabled;

    const saved = await this.preferenceRepo.save(preference);

    return this.mapPreferenceToResponse(saved);
  }

  // ------------------------------------------------------------------
  // Webhook Endpoints
  // ------------------------------------------------------------------
  async createWebhookEndpoint(
    dto: CreateWebhookEndpointDto,
    tenantId: string
  ): Promise<WebhookEndpointResponseDto> {
    const endpoint = this.webhookRepo.create({
      ...dto,
      tenantId,
    });

    const saved = await this.webhookRepo.save(endpoint);

    return this.mapWebhookToResponse(saved);
  }

  async getWebhookEndpoints(tenantId: string): Promise<WebhookEndpointResponseDto[]> {
    const endpoints = await this.webhookRepo.findByTenant(tenantId);
    return endpoints.map((e) => this.mapWebhookToResponse(e));
  }

  async deleteWebhookEndpoint(id: string, tenantId: string): Promise<{ success: boolean }> {
    const result = await this.webhookRepo.delete({ id, tenantId });
    if (result.affected === 0) {
      throw new NotFoundException('Webhook endpoint not found');
    }
    return { success: true };
  }

  // ------------------------------------------------------------------
  // Send Webhook
  // ------------------------------------------------------------------
  async sendWebhookToEndpoints(
    tenantId: string,
    event: string,
    payload: Record<string, unknown>
  ): Promise<{ sent: number; failed: number }> {
    const endpoints = await this.webhookRepo.findByTenantAndEvent(tenantId, event);

    let sent = 0;
    let failed = 0;

    for (const endpoint of endpoints) {
      try {
        // In production, use HTTP client (axios/node-fetch) to deliver
        // For now, log and simulate success
        this.logger.log(`Webhook delivery: ${event} -> ${endpoint.url}`);

        await this.webhookDeliveryRepo.save({
          webhookEndpointId: endpoint.id,
          event,
          payload,
          statusCode: 200,
          responseBody: 'OK',
        });

        sent++;
      } catch (error) {
        this.logger.error(`Webhook delivery failed: ${event} -> ${endpoint.url}: ${error.message}`);
        failed++;
      }
    }

    return { sent, failed };
  }

  // ------------------------------------------------------------------
  // Weekly Digest
  // ------------------------------------------------------------------
  async sendWeeklyDigest(userId: string, tenantId: string): Promise<{ success: boolean }> {
    const preferences = await this.preferenceRepo.findByUserAndType(
      userId,
      NotificationType.WEEKLY_DIGEST,
      tenantId
    );

    if (!preferences?.emailEnabled && !preferences?.inAppEnabled) {
      return { success: true }; // user opted out
    }

    // Get user's unread notifications from past week
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const notifications = await this.notificationRepo.find({
      where: {
        userId,
        tenantId,
        createdAt: MoreThan(weekAgo),
      },
    });

    if (notifications.length === 0) {
      return { success: true }; // nothing to digest
    }

    const title = `Weekly Digest — ${notifications.length} notifications`;
    const message = `You have ${notifications.length} unread notifications from the past week.`;

    await this.notifyUser(userId, tenantId, NotificationType.WEEKLY_DIGEST, title, message, {
      channels: [NotificationChannel.EMAIL, NotificationChannel.IN_APP],
    });

    return { success: true };
  }

  // ------------------------------------------------------------------
  // Private Helpers
  // ------------------------------------------------------------------
  private async sendEmail(notification: Notification): Promise<void> {
    try {
      // In production, use nodemailer or email service provider
      this.logger.log(`Email notification: ${notification.title} -> ${notification.userId}`);

      await this.markSent(notification.id);
    } catch (error) {
      await this.markFailed(notification.id, error.message);
    }
  }

  private async markSent(id: string): Promise<void> {
    await this.notificationRepo.update(id, {
      status: NotificationStatus.SENT,
      sentAt: new Date(),
    });
  }

  private async markFailed(id: string, reason: string): Promise<void> {
    await this.notificationRepo.update(id, {
      status: NotificationStatus.FAILED,
      failedReason: reason,
      retryCount: () => 'retry_count + 1',
    });
  }

  private mapToResponse(notification: Notification): NotificationResponseDto {
    return {
      id: notification.id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      channel: notification.channel,
      status: notification.status,
      entityType: notification.entityType ?? null,
      entityId: notification.entityId ?? null,
      metadata: notification.metadata,
      sentAt: notification.sentAt?.toISOString() ?? null,
      readAt: notification.readAt?.toISOString() ?? null,
      isRead: notification.isRead,
      createdAt: notification.createdAt.toISOString(),
    };
  }

  private mapPreferenceToResponse(
    preference: NotificationPreference
  ): NotificationPreferenceResponseDto {
    return {
      id: preference.id,
      type: preference.type,
      emailEnabled: preference.emailEnabled,
      inAppEnabled: preference.inAppEnabled,
      webhookEnabled: preference.webhookEnabled,
      smsEnabled: preference.smsEnabled,
      createdAt: preference.createdAt.toISOString(),
      updatedAt: preference.updatedAt.toISOString(),
    };
  }

  private mapWebhookToResponse(endpoint: WebhookEndpoint): WebhookEndpointResponseDto {
    return {
      id: endpoint.id,
      name: endpoint.name,
      url: endpoint.url,
      events: endpoint.events,
      isActive: endpoint.isActive,
      failedDeliveries: endpoint.failedDeliveries,
      createdAt: endpoint.createdAt.toISOString(),
      updatedAt: endpoint.updatedAt.toISOString(),
    };
  }
}
