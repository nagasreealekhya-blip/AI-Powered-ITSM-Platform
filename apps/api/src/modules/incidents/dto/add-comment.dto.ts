/**
 * AddCommentDto — DTO for adding a comment or internal note to a ticket.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsBoolean, IsOptional } from 'class-validator';

export class AddCommentDto {
  @ApiProperty({ example: 'Checking Exchange server logs' })
  @IsString()
  @IsNotEmpty()
  body: string;

  @ApiPropertyOptional({ example: false, description: 'True = agent-only note' })
  @IsOptional()
  @IsBoolean()
  isInternal?: boolean;
}
