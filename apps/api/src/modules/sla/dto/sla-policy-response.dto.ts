/**
 * SLAPolicyResponseDto — response shape for SLA policy.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SLAPolicyResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  tenantId: string;

  @ApiProperty({ example: 'P1 Critical - Email/Exchange' })
  name: string;

  @ApiPropertyOptional({ example: 'uuid' })
  priorityId?: string | null;

  @ApiPropertyOptional({ example: 'uuid' })
  categoryId?: string | null;

  @ApiProperty({ example: 15 })
  responseMinutes: number;

  @ApiProperty({ example: 240 })
  resolutionMinutes: number;

  @ApiProperty({ example: true })
  businessHoursOnly: boolean;

  @ApiProperty({ example: 60 })
  escalationMinutes: number;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}
