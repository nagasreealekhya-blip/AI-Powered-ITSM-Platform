/**
 * NotificationPreferenceDto — response shape for notification preferences.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class NotificationPreferenceResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'ticket_assigned' })
  type: string;

  @ApiProperty({ example: true })
  emailEnabled: boolean;

  @ApiProperty({ example: true })
  inAppEnabled: boolean;

  @ApiProperty({ example: false })
  webhookEnabled: boolean;

  @ApiProperty({ example: false })
  smsEnabled: boolean;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}

export class UpdateNotificationPreferenceDto {
  @ApiPropertyOptional({ example: true })
  emailEnabled?: boolean;

  @ApiPropertyOptional({ example: true })
  inAppEnabled?: boolean;

  @ApiPropertyOptional({ example: false })
  webhookEnabled?: boolean;

  @ApiPropertyOptional({ example: false })
  smsEnabled?: boolean;
}
