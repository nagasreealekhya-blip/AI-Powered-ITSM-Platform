/**
 * NotificationResponseDto — response shape for notification data.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class NotificationResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'ticket_assigned' })
  type: string;

  @ApiProperty({ example: 'Ticket INC-1001 assigned to you' })
  title: string;

  @ApiProperty({ example: 'Jordan Reyes has assigned ticket INC-1001 to you' })
  message: string;

  @ApiProperty({ example: 'email' })
  channel: string;

  @ApiProperty({ example: 'pending' })
  status: string;

  @ApiPropertyOptional({ example: 'ticket' })
  entityType?: string | null;

  @ApiPropertyOptional({ example: 'uuid' })
  entityId?: string | null;

  @ApiProperty({ example: { ticketNumber: 'INC-1001' } })
  metadata: Record<string, unknown>;

  @ApiPropertyOptional({ example: '2026-12-27T10:00:00Z' })
  sentAt?: string | null;

  @ApiPropertyOptional({ example: '2026-12-27T10:05:00Z' })
  readAt?: string | null;

  @ApiProperty({ example: false })
  isRead: boolean;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;
}
