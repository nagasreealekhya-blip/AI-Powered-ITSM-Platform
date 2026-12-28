/**
 * Notifications Module — notification domain.
 * Entities: Notification, NotificationPreference, WebhookEndpoint, WebhookDelivery.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsController } from './notifications.controller';
import { NotificationService } from './services/notification.service';
import { NotificationRepository } from './repositories/notification.repository';
import { NotificationPreferenceRepository } from './repositories/notification-preference.repository';
import { WebhookEndpointRepository } from './repositories/webhook-endpoint.repository';
import {
  Notification,
  NotificationPreference,
  WebhookEndpoint,
  WebhookDelivery,
} from './entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Notification,
      NotificationPreference,
      WebhookEndpoint,
      WebhookDelivery,
    ]),
  ],
  controllers: [NotificationsController],
  providers: [
    NotificationService,
    NotificationRepository,
    NotificationPreferenceRepository,
    WebhookEndpointRepository,
  ],
  exports: [NotificationService],
})
export class NotificationsModule {}
