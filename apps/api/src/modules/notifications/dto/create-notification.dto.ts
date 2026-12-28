/**
 * CreateNotificationDto — DTO for creating a new notification.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsEnum,
} from 'class-validator';
import { NotificationChannel } from '../enums/notification-channel.enum';

export class CreateNotificationDto {
  @ApiProperty({ example: 'uuid', description: 'Recipient user ID' })
  @IsUUID()
  @IsNotEmpty()
  userId: string;

  @ApiProperty({ example: 'ticket_assigned' })
  @IsString()
  @IsNotEmpty()
  type: string;

  @ApiProperty({ example: 'Ticket INC-1001 assigned to you' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 'Jordan Reyes has assigned ticket INC-1001 to you' })
  @IsString()
  @IsNotEmpty()
  message: string;

  @ApiPropertyOptional({
    enum: NotificationChannel,
    example: 'email',
    description: 'Delivery channel',
  })
  @IsOptional()
  @IsEnum(NotificationChannel)
  channel?: NotificationChannel;

  @ApiPropertyOptional({ example: 'ticket', description: 'Related entity type' })
  @IsOptional()
  @IsString()
  entityType?: string;

  @ApiPropertyOptional({ example: 'uuid', description: 'Related entity ID' })
  @IsOptional()
  @IsUUID()
  entityId?: string;

  @ApiPropertyOptional({ example: { ticketNumber: 'INC-1001' } })
  @IsOptional()
  @IsArray()
  metadata?: Record<string, unknown>;
}
