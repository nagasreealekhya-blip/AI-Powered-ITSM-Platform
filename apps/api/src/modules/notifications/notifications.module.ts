/**
 * Notifications Module — notification domain.
 * Entities: Notification, NotificationPreference, WebhookEndpoint, WebhookDelivery.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsController } from './notifications.controller';
import { NotificationService } from './services/notification.service';
import { EmailService } from './email.service';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationRepository } from './repositories/notification.repository';
import { NotificationPreferenceRepository } from './repositories/notification-preference.repository';
import { WebhookEndpointRepository } from './repositories/webhook-endpoint.repository';
import { Notification, NotificationPreference, WebhookEndpoint, WebhookDelivery } from './entities';
import { User } from '../auth/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Notification,
      NotificationPreference,
      WebhookEndpoint,
      WebhookDelivery,
      User,
    ]),
  ],
  controllers: [NotificationsController],
  providers: [
    NotificationService,
    EmailService,
    NotificationsGateway,
    NotificationRepository,
    NotificationPreferenceRepository,
    WebhookEndpointRepository,
  ],
  exports: [NotificationService, EmailService, NotificationsGateway],
})
export class NotificationsModule {}
