/**
 * IncidentResponseDto — standard response shape for ticket data.
 * Used across list and detail endpoints.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class IncidentResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'INC-1001' })
  ticketNumber: string;

  @ApiProperty({ example: 'Email not working since 9am' })
  title: string;

  @ApiProperty({ example: 'Cannot send or receive email on Outlook' })
  description: string;

  @ApiProperty({ example: 'new' })
  status: string;

  @ApiProperty({ example: { id: 'uuid', name: 'P2 - High', level: 2 } })
  priority: Record<string, unknown>;

  @ApiProperty({ example: { id: 'uuid', name: 'Email/Exchange' } })
  category: Record<string, unknown>;

  @ApiProperty({ example: { id: 'uuid', name: 'Samira Patel' } })
  requester: Record<string, unknown>;

  @ApiPropertyOptional({ example: { id: 'uuid', name: 'Jordan Reyes' } })
  assignee?: Record<string, unknown> | null;

  @ApiProperty({
    example: { category: 0.92, priority: 0.85, assignee: 0.78 },
  })
  aiSuggestions: Record<string, number>;

  @ApiProperty({ example: false })
  aiRequiresConfirmation: boolean;

  @ApiProperty({ example: '2026-12-27T14:00:00Z' })
  slaDueAt: string;

  @ApiProperty({ example: false })
  slaBreached: boolean;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}
