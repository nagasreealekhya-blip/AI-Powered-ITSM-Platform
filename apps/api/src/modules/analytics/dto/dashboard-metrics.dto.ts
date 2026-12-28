/**
 * DashboardMetricsDto — executive dashboard metrics response.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TicketVolumeByPriorityDto {
  @ApiProperty({ example: 'P1 - Critical' })
  priority: string;

  @ApiProperty({ example: 12 })
  count: number;
}

export class TicketVolumeByCategoryDto {
  @ApiProperty({ example: 'Email/Exchange' })
  category: string;

  @ApiProperty({ example: 45 })
  count: number;
}

export class DashboardMetricsDto {
  @ApiProperty({ example: '2026-12-27' })
  metricDate: string;

  @ApiProperty({ example: 1250 })
  totalTickets: number;

  @ApiProperty({ example: 234 })
  openTickets: number;

  @ApiProperty({ example: 890 })
  closedTickets: number;

  @ApiProperty({ example: 756 })
  resolvedTickets: number;

  @ApiProperty({ example: 94 })
  breachedTickets: number;

  @ApiProperty({ example: 92.3 })
  slaCompliancePercent: number;

  @ApiProperty({ example: 18.5 })
  avgResolutionHours: number;

  @ApiProperty({ example: 3.2 })
  avgResponseHours: number;

  @ApiProperty({ type: [TicketVolumeByPriorityDto] })
  ticketVolumeByPriority: TicketVolumeByPriorityDto[];

  @ApiProperty({ type: [TicketVolumeByCategoryDto] })
  ticketVolumeByCategory: TicketVolumeByCategoryDto[];

  @ApiProperty({ example: '2026-12-27T10:00:00Z' })
  generatedAt: string;
}
