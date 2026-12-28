/**
 * ProblemResponseDto — response shape for problem data.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProblemResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'PRB-1001' })
  problemNumber: string;

  @ApiProperty({ example: 'Recurring Exchange server outages' })
  title: string;

  @ApiProperty({ example: 'Multiple P1 incidents reported for email downtime' })
  description: string;

  @ApiProperty({ example: 'open' })
  status: string;

  @ApiPropertyOptional({ example: 'high' })
  severity?: string | null;

  @ApiPropertyOptional({ example: 'DNS misconfiguration on primary server' })
  rootCause?: string | null;

  @ApiPropertyOptional({ example: 'Restart DNS service' })
  workaround?: string | null;

  @ApiProperty({ example: { id: 'uuid', name: 'Jordan Reyes' } })
  createdBy: Record<string, unknown>;

  @ApiProperty({ example: 3 })
  linkedIncidentCount: number;

  @ApiPropertyOptional({ example: { id: 'uuid', errorSummary: 'DNS fails under load' } })
  knownError?: Record<string, unknown> | null;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}
