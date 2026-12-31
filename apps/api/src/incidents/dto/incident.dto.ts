import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Impact, Urgency, IncidentStatus } from '@resolveiq/shared';

export class CreateIncidentDto {
  @ApiProperty({ example: 'VPN disconnects every few minutes' })
  @IsString()
  @MinLength(4)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  description?: string;

  @ApiPropertyOptional({ example: 'Network' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  subcategory?: string;

  @ApiPropertyOptional({ enum: Object.values(Impact) })
  @IsOptional()
  @IsIn(Object.values(Impact))
  impact?: Impact;

  @ApiPropertyOptional({ enum: Object.values(Urgency) })
  @IsOptional()
  @IsIn(Object.values(Urgency))
  urgency?: Urgency;

  @ApiPropertyOptional({ enum: ['P1', 'P2', 'P3', 'P4'] })
  @IsOptional()
  @IsIn(['P1', 'P2', 'P3', 'P4'])
  priority?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assigneeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  teamId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  relatedAssetId?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  tags?: string[];
}

export class UpdateIncidentDto extends PartialType(CreateIncidentDto) {}

export class TransitionIncidentDto {
  @ApiProperty({ enum: Object.values(IncidentStatus) })
  @IsIn(Object.values(IncidentStatus))
  status!: IncidentStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  resolutionSummary?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  resolutionCode?: string;
}

export class CreateCommentDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  body!: string;

  @ApiPropertyOptional({ enum: ['PUBLIC', 'INTERNAL'], default: 'PUBLIC' })
  @IsOptional()
  @IsIn(['PUBLIC', 'INTERNAL'])
  visibility?: 'PUBLIC' | 'INTERNAL';
}
