/**
 * SLAComplianceDto — SLA compliance by priority/category response.
 */
import { ApiProperty } from '@nestjs/swagger';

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

export class SLAComplianceByCategoryDto {
  @ApiProperty({ example: 'Email/Exchange' })
  category: string;

  @ApiProperty({ example: 88.2 })
  compliancePercent: number;

  @ApiProperty({ example: 120 })
  totalTickets: number;

  @ApiProperty({ example: 14 })
  breachedTickets: number;
}

export class SLAComplianceDto {
  @ApiProperty({ example: 92.3 })
  overallCompliancePercent: number;

  @ApiProperty({ type: [SLAComplianceByPriorityDto] })
  byPriority: SLAComplianceByPriorityDto[];

  @ApiProperty({ type: [SLAComplianceByCategoryDto] })
  byCategory: SLAComplianceByCategoryDto[];

  @ApiProperty({ example: '2026-12-27T10:00:00Z' })
  generatedAt: string;
}
