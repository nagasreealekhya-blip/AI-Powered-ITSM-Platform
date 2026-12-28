/**
 * UpdateProblemDto — DTO for updating a problem record.
 * Supports partial updates including root cause, workaround, status.
 */
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  MaxLength,
} from 'class-validator';
import { ProblemStatus } from '../enums/problem-status.enum';
import { ProblemSeverity } from '../enums/problem-severity.enum';

export class UpdateProblemDto {
  @ApiPropertyOptional({ example: 'Root cause identified: DNS misconfiguration' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  rootCause?: string;

  @ApiPropertyOptional({ example: 'Restart DNS service on primary server' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  workaround?: string;

  @ApiPropertyOptional({ enum: ProblemStatus, example: 'investigating' })
  @IsOptional()
  @IsEnum(ProblemStatus)
  status?: ProblemStatus;

  @ApiPropertyOptional({ enum: ProblemSeverity, example: 'critical' })
  @IsOptional()
  @IsEnum(ProblemSeverity)
  severity?: ProblemSeverity;
}
