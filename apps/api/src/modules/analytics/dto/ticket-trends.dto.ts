/**
 * TicketTrendsDto — ticket volume trends over time for charts.
 */
import { ApiProperty } from '@nestjs/swagger';

export class TicketTrendPointDto {
  @ApiProperty({ example: '2026-12-20' })
  date: string;

  @ApiProperty({ example: 45 })
  created: number;

  @ApiProperty({ example: 38 })
  resolved: number;

  @ApiProperty({ example: 32 })
  closed: number;
}

export class TicketTrendsDto {
  @ApiProperty({ type: [TicketTrendPointDto] })
  trends: TicketTrendPointDto[];

  @ApiProperty({ example: '2026-11-27' })
  startDate: string;

  @ApiProperty({ example: '2026-12-27' })
  endDate: string;
}
