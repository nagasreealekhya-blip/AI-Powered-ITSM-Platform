/**
 * Notifications Controller — REST API for notifications.
 * Endpoints: create notification, list notifications, unread count,
 * mark as read/mark all read, preferences, webhook endpoints,
 * weekly digest, send webhook event.
 */
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationService } from './services/notification.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { NotificationResponseDto } from './dto/notification-response.dto';
import {
  NotificationPreferenceResponseDto,
  UpdateNotificationPreferenceDto,
} from './dto/notification-preference.dto';
import { CreateWebhookEndpointDto, WebhookEndpointResponseDto } from './dto/webhook-endpoint.dto';
import { MarkReadDto } from './dto/mark-read.dto';
import { NotificationChannel } from './enums/notification-channel.enum';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { User } from '../auth/entities/user.entity';

@ApiTags('notifications')
@ApiBearerAuth('access-token')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationService) {}

  // ------------------------------------------------------------------
  // Create Notification
  // ------------------------------------------------------------------
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('notifications:send')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create and send a notification' })
  @ApiResponse({ status: 201, type: NotificationResponseDto })
  async create(
    @Body() dto: CreateNotificationDto,
    @CurrentUser() user: User
  ): Promise<NotificationResponseDto> {
    return this.service.createNotification(dto, user.tenantId);
  }

  // ------------------------------------------------------------------
  // Notify User (respects preferences)
  // ------------------------------------------------------------------
  @Post('notify')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician')
  @Permissions('notifications:send')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Notify user respecting their preferences' })
  @ApiResponse({ status: 200, type: [NotificationResponseDto] })
  async notifyUser(
    @Body()
    body: {
      userId: string;
      type: string;
      title: string;
      message: string;
      entityType?: string;
      entityId?: string;
      metadata?: Record<string, unknown>;
      channels?: NotificationChannel[];
    },
    @CurrentUser() user: User
  ): Promise<NotificationResponseDto[]> {
    return this.service.notifyUser(
      body.userId,
      user.tenantId,
      body.type,
      body.title,
      body.message,
      {
        entityType: body.entityType,
        entityId: body.entityId,
        metadata: body.metadata,
        channels: body.channels,
      }
    );
  }

  // ------------------------------------------------------------------
  // Get Notifications
  // ------------------------------------------------------------------
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('notifications:read')
  @ApiOperation({ summary: 'Get notifications for current user' })
  @ApiResponse({ status: 200, description: 'Paginated notification list' })
  async list(
    @Query()
    query: {
      page?: number;
      limit?: number;
      unreadOnly?: string;
      type?: string;
    },
    @CurrentUser() user: User
  ) {
    return this.service.getNotifications(user.id, user.tenantId, {
      page: query.page,
      limit: query.limit,
      unreadOnly: query.unreadOnly === 'true',
      type: query.type,
    });
  }

  // ------------------------------------------------------------------
  // Unread Count
  // ------------------------------------------------------------------
  @Get('unread-count')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('notifications:read')
  @ApiOperation({ summary: 'Get unread notification count' })
  @ApiResponse({ status: 200, description: 'Unread count' })
  async getUnreadCount(@CurrentUser() user: User): Promise<{ count: number }> {
    const count = await this.service.getUnreadCount(user.id, user.tenantId);
    return { count };
  }

  // ------------------------------------------------------------------
  // Mark as Read
  // ------------------------------------------------------------------
  @Post('mark-read')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('notifications:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark notifications as read' })
  @ApiResponse({ status: 200, description: 'Notifications marked read' })
  async markAsRead(
    @Body() dto: MarkReadDto,
    @CurrentUser() user: User
  ): Promise<{ affected: number }> {
    return this.service.markAsRead(user.id, user.tenantId, dto);
  }

  // ------------------------------------------------------------------
  // Mark All as Read
  // ------------------------------------------------------------------
  @Post('mark-all-read')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('notifications:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark all notifications as read' })
  @ApiResponse({ status: 200, description: 'All notifications marked read' })
  async markAllAsRead(@CurrentUser() user: User): Promise<{ affected: number }> {
    return this.service.markAllAsRead(user.id, user.tenantId);
  }

  // ------------------------------------------------------------------
  // Notification Preferences
  // ------------------------------------------------------------------
  @Get('preferences')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('notifications:read')
  @ApiOperation({ summary: 'Get notification preferences' })
  @ApiResponse({ status: 200, type: [NotificationPreferenceResponseDto] })
  async getPreferences(@CurrentUser() user: User): Promise<NotificationPreferenceResponseDto[]> {
    return this.service.getPreferences(user.id, user.tenantId);
  }

  @Patch('preferences/:type')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester', 'viewer')
  @Permissions('notifications:read')
  @ApiOperation({ summary: 'Update notification preference for a type' })
  @ApiResponse({ status: 200, type: NotificationPreferenceResponseDto })
  async updatePreference(
    @Param('type') type: string,
    @Body() dto: UpdateNotificationPreferenceDto,
    @CurrentUser() user: User
  ): Promise<NotificationPreferenceResponseDto> {
    return this.service.updatePreference(user.id, user.tenantId, type, dto);
  }

  // ------------------------------------------------------------------
  // Webhook Endpoints
  // ------------------------------------------------------------------
  @Post('webhooks')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('notifications:manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a webhook endpoint' })
  @ApiResponse({ status: 201, type: WebhookEndpointResponseDto })
  async createWebhookEndpoint(
    @Body() dto: CreateWebhookEndpointDto,
    @CurrentUser() user: User
  ): Promise<WebhookEndpointResponseDto> {
    return this.service.createWebhookEndpoint(dto, user.tenantId);
  }

  @Get('webhooks')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('notifications:manage')
  @ApiOperation({ summary: 'List webhook endpoints' })
  @ApiResponse({ status: 200, type: [WebhookEndpointResponseDto] })
  async getWebhookEndpoints(@CurrentUser() user: User): Promise<WebhookEndpointResponseDto[]> {
    return this.service.getWebhookEndpoints(user.tenantId);
  }

  @Delete('webhooks/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin')
  @Permissions('notifications:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a webhook endpoint' })
  @ApiResponse({ status: 200, description: 'Webhook deleted' })
  async deleteWebhookEndpoint(
    @Param('id') id: string,
    @CurrentUser() user: User
  ): Promise<{ success: boolean }> {
    return this.service.deleteWebhookEndpoint(id, user.tenantId);
  }

  // ------------------------------------------------------------------
  // Send Webhook Event (trigger outbound webhooks)
  // ------------------------------------------------------------------
  @Post('webhooks/send')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager')
  @Permissions('notifications:manage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send webhook event to all subscribed endpoints' })
  @ApiResponse({ status: 200, description: 'Webhook delivery results' })
  async sendWebhookEvent(
    @Body()
    body: {
      event: string;
      payload: Record<string, unknown>;
    },
    @CurrentUser() user: User
  ) {
    return this.service.sendWebhookToEndpoints(user.tenantId, body.event, body.payload);
  }

  // ------------------------------------------------------------------
  // Weekly Digest
  // ------------------------------------------------------------------
  @Post('digest/weekly')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin', 'manager', 'technician', 'requester')
  @Permissions('notifications:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send weekly digest to current user' })
  @ApiResponse({ status: 200, description: 'Digest sent' })
  async sendWeeklyDigest(@CurrentUser() user: User): Promise<{ success: boolean }> {
    return this.service.sendWeeklyDigest(user.id, user.tenantId);
  }
}
