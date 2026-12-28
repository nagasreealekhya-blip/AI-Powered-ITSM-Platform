/**
 * GenerateKBFromTicketDto — DTO for AI-assisted KB article generation from a ticket.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class GenerateKBFromTicketDto {
  @ApiProperty({ example: 'uuid', description: 'Ticket ID to generate article from' })
  @IsUUID()
  @IsNotEmpty()
  ticketId: string;

  @ApiPropertyOptional({ example: 'How to fix common Outlook issues' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  titleOverride?: string;

  @ApiPropertyOptional({ example: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
