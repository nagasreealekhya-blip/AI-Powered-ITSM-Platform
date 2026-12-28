/**
 * Webhook endpoint DTOs.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsNotEmpty,
  MaxLength,
  IsOptional,
  IsArray,
  IsUrl,
} from 'class-validator';

export class CreateWebhookEndpointDto {
  @ApiProperty({ example: 'Ticket Events Webhook' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @ApiProperty({ example: 'https://hooks.example.com/itsm' })
  @IsUrl()
  url: string;

  @ApiPropertyOptional({ example: 'webhook-secret-key' })
  @IsOptional()
  @IsString()
  secret?: string;

  @ApiProperty({
    example: ['ticket.created', 'ticket.status_changed', 'sla.breached'],
    description: 'Events to subscribe to',
  })
  @IsArray()
  events: string[];
}

export class WebhookEndpointResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Ticket Events Webhook' })
  name: string;

  @ApiProperty({ example: 'https://hooks.example.com/itsm' })
  url: string;

  @ApiProperty({ example: ['ticket.created', 'ticket.status_changed'] })
  events: string[];

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: 0 })
  failedDeliveries: number;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}
