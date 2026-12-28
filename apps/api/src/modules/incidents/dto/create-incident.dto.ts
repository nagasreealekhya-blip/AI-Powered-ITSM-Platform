/**
 * CreateIncidentDto — DTO for creating a new incident ticket.
 * Validated via class-validator with whitelist + forbidNonWhitelisted.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsNotEmpty,
  MaxLength,
  IsOptional,
  IsEnum,
} from 'class-validator';
import { IncidentSource } from '../enums/incident-source.enum';

export class CreateIncidentDto {
  @ApiProperty({ example: 'Email not working since 9am' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string;

  @ApiProperty({ example: 'Cannot send or receive email on Outlook since 9am' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({ example: 'uuid', description: 'Category ID' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ example: 'uuid', description: 'Priority ID' })
  @IsOptional()
  @IsUUID()
  priorityId?: string;

  @ApiPropertyOptional({
    enum: IncidentSource,
    example: 'portal',
    description: 'Source of the ticket',
  })
  @IsOptional()
  @IsEnum(IncidentSource)
  source?: IncidentSource;
}
