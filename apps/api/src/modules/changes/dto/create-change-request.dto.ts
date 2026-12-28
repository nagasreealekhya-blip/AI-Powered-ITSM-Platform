/**
 * CreateChangeRequestDto — DTO for creating a new change request.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsNotEmpty,
  MaxLength,
  IsOptional,
  IsEnum,
  IsDateString,
} from 'class-validator';
import { ChangeType } from '../enums/change-type.enum';
import { ChangeRisk } from '../enums/change-risk.enum';

export class CreateChangeRequestDto {
  @ApiProperty({ example: 'Apply security patches to Exchange servers' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string;

  @ApiProperty({ example: 'Apply cumulative security updates to all Exchange 2019 servers' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({ enum: ChangeType, example: 'normal' })
  @IsEnum(ChangeType)
  type: ChangeType;

  @ApiProperty({ enum: ChangeRisk, example: 'medium' })
  @IsEnum(ChangeRisk)
  risk: ChangeRisk;

  @ApiProperty({ example: 'medium' })
  @IsString()
  @IsNotEmpty()
  impact: string;

  @ApiProperty({ example: 'Rollback patches and restore from snapshot' })
  @IsString()
  @IsNotEmpty()
  rollbackPlan: string;

  @ApiProperty({ example: '2026-12-28T02:00:00Z', description: 'Planned start time (UTC)' })
  @IsDateString()
  plannedStart: string;

  @ApiProperty({ example: '2026-12-28T04:00:00Z', description: 'Planned end time (UTC)' })
  @IsDateString()
  plannedEnd: string;

  @ApiPropertyOptional({ example: 'uuid', description: 'Related incident ID' })
  @IsOptional()
  @IsUUID()
  relatedIncidentId?: string;

  @ApiPropertyOptional({ example: 'uuid', description: 'Related problem ID' })
  @IsOptional()
  @IsUUID()
  relatedProblemId?: string;
}
