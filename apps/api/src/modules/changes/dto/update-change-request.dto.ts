/**
 * UpdateChangeRequestDto — DTO for updating a change request (partial).
 */
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { ChangeStatus } from '../enums/change-status.enum';
import { ChangeType } from '../enums/change-type.enum';
import { ChangeRisk } from '../enums/change-risk.enum';

export class UpdateChangeRequestDto {
  @ApiPropertyOptional({ example: 'Apply security patches to Exchange servers' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  title?: string;

  @ApiPropertyOptional({ example: 'Updated description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: ChangeType })
  @IsOptional()
  @IsEnum(ChangeType)
  type?: ChangeType;

  @ApiPropertyOptional({ enum: ChangeRisk })
  @IsOptional()
  @IsEnum(ChangeRisk)
  risk?: ChangeRisk;

  @ApiPropertyOptional({ example: 'high' })
  @IsOptional()
  @IsString()
  impact?: string;

  @ApiPropertyOptional({ example: 'Rollback patches and restore from snapshot' })
  @IsOptional()
  @IsString()
  rollbackPlan?: string;

  @ApiPropertyOptional({ example: '2026-12-28T02:00:00Z' })
  @IsOptional()
  @IsDateString()
  plannedStart?: string;

  @ApiPropertyOptional({ example: '2026-12-28T04:00:00Z' })
  @IsOptional()
  @IsDateString()
  plannedEnd?: string;

  @ApiPropertyOptional({ enum: ChangeStatus, example: 'submitted' })
  @IsOptional()
  @IsEnum(ChangeStatus)
  status?: ChangeStatus;
}
