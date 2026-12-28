/**
 * UpdateIncidentDto — DTO for updating ticket fields.
 * Supports partial updates; changed fields are audited automatically.
 */
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsUUID, IsOptional, IsEnum } from 'class-validator';
import { TicketStatus } from '../enums/ticket-status.enum';

export class UpdateIncidentDto {
  @ApiPropertyOptional({ enum: TicketStatus, example: 'in_progress' })
  @IsOptional()
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  @ApiPropertyOptional({ example: 'uuid', description: 'Assignee user ID' })
  @IsOptional()
  @IsUUID()
  assigneeId?: string;

  @ApiPropertyOptional({ example: 'uuid', description: 'Category ID' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ example: 'uuid', description: 'Priority ID' })
  @IsOptional()
  @IsUUID()
  priorityId?: string;

  @ApiPropertyOptional({ example: 'Starting investigation', maxLength: 1000 })
  @IsOptional()
  @IsString()
  reason?: string;
}
