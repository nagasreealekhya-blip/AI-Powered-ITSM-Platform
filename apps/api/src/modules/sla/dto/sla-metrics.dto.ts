/**
 * SLAMetricsDto — SLA dashboard metrics.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SLAComplianceByPriorityDto {
  @ApiProperty({ example: 'P1 - Critical' })
  priority: string;

  @ApiProperty({ example: 94.5 })
  compliancePercent: number;

  @ApiProperty({ example: 45 })
  totalTickets: number;

  @ApiProperty({ example: 3 })
  breachedTickets: number;

  @ApiProperty({ example: 2.5 })
  avgResolutionHours: number;
}

export class SLAMetricsDto {
  @ApiProperty({ example: 92.3 })
  overallCompliancePercent: number;

  @ApiProperty({ example: 1250 })
  totalTickets: number;

  @ApiProperty({ example: 94 })
  breachedTickets: number;

  @ApiProperty({ example: 3.2 })
  avgResponseHours: number;

  @ApiProperty({ example: 18.5 })
  avgResolutionHours: number;

  @ApiProperty({ type: [SLAComplianceByPriorityDto] })
  byPriority: SLAComplianceByPriorityDto[];

  @ApiProperty({ example: '2026-12-27T10:00:00Z' })
  generatedAt: string;
}
