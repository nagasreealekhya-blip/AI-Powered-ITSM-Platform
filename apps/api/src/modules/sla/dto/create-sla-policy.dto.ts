/**
 * CreateSLAPolicyDto — DTO for creating an SLA policy.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsUUID, IsNotEmpty, IsInt, Min, IsOptional, IsBoolean } from 'class-validator';

export class CreateSLAPolicyDto {
  @ApiProperty({ example: 'P1 Critical - Email/Exchange' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({
    example: 'uuid',
    description: 'Priority ID (optional - applies to all if omitted)',
  })
  @IsOptional()
  @IsUUID()
  priorityId?: string;

  @ApiPropertyOptional({
    example: 'uuid',
    description: 'Category ID (optional - applies to all if omitted)',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiProperty({ example: 15, description: 'Response SLA in minutes' })
  @IsInt()
  @Min(1)
  responseMinutes: number;

  @ApiProperty({ example: 240, description: 'Resolution SLA in minutes' })
  @IsInt()
  @Min(1)
  resolutionMinutes: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  businessHoursOnly?: boolean;

  @ApiPropertyOptional({
    example: 60,
    default: 60,
    description: 'Escalation delay in minutes after breach',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  escalationMinutes?: number;
}
