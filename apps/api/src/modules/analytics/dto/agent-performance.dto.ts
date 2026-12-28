/**
 * AgentPerformanceDto — per-agent performance metrics response.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AgentPerformanceDto {
  @ApiProperty({ example: 'uuid' })
  agentId: string;

  @ApiProperty({ example: 'Jordan Reyes' })
  agentName: string;

  @ApiProperty({ example: 45 })
  ticketsAssigned: number;

  @ApiProperty({ example: 38 })
  ticketsResolved: number;

  @ApiProperty({ example: 2 })
  ticketsReopened: number;

  @ApiProperty({ example: 14.2 })
  avgResolutionHours: number;

  @ApiProperty({ example: 2.1 })
  avgResponseHours: number;

  @ApiProperty({ example: 35 })
  slaMetCount: number;

  @ApiProperty({ example: 3 })
  slaBreachedCount: number;

  @ApiProperty({ example: 92.1 })
  slaCompliancePercent: number;

  @ApiProperty({ example: 5.3 })
  reopenRatePercent: number;
}
