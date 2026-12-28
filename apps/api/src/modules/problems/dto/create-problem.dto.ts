/**
 * CreateProblemDto — DTO for creating a new problem record.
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
import { ProblemSeverity } from '../enums/problem-severity.enum';

export class CreateProblemDto {
  @ApiProperty({ example: 'Recurring Exchange server outages' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string;

  @ApiProperty({ example: 'Multiple P1 incidents reported for email downtime' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({ enum: ProblemSeverity, example: 'high' })
  @IsOptional()
  @IsEnum(ProblemSeverity)
  severity?: ProblemSeverity;

  @ApiPropertyOptional({ example: 'uuid', description: 'Linked incident IDs' })
  @IsOptional()
  linkedIncidentIds?: string[];
}
