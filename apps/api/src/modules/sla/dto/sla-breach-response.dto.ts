/**
 * SLABreachResponseDto — response shape for SLA breach records.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SLABreachResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  ticketId: string;

  @ApiProperty({ example: 'INC-1001' })
  ticketNumber: string;

  @ApiProperty({ example: 'response' })
  breachType: string;

  @ApiProperty({ example: '2026-12-27T14:00:00Z' })
  breachedAt: string;

  @ApiProperty({ example: false })
  escalated: boolean;

  @ApiPropertyOptional({ example: '2026-12-27T15:00:00Z' })
  escalatedAt?: string | null;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;
}
