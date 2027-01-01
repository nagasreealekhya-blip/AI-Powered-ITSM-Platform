import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@resolveiq/shared';
import { NotificationsService } from './notifications.service';
import { CurrentUser, RequirePermissions } from '../common/decorators';
import type { AuthUser } from '../common/auth-user';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: any) {
    return this.notifications.listForUser(user.id, query);
  }

  @Get('unread-count')
  unread(@CurrentUser() user: AuthUser) {
    return this.notifications.unreadCount(user.id).then((count) => ({ count }));
  }

  @Post('read-all')
  readAll(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user.id);
  }

  @Post(':id/read')
  read(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.notifications.markRead(id, user.id);
  }

  @Get('preferences')
  getPrefs(@CurrentUser() user: AuthUser) {
    return this.notifications.getPreferences(user.id);
  }

  @Post('email-test')
  @RequirePermissions(Permissions.NOTIFICATION_MANAGE)
  @ApiOperation({ summary: 'Send a test email through the configured transport' })
  emailTest(@CurrentUser() user: AuthUser) {
    return this.notifications.sendTestEmail(user);
  }

  @Patch('preferences')
  updatePrefs(@CurrentUser() user: AuthUser, @Body() body: Record<string, boolean>) {
    return this.notifications.updatePreferences(user.id, body);
  }
}
