/**
 * KBFeedbackDto — DTO for submitting article feedback.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class KBFeedbackDto {
  @ApiProperty({ example: true, description: 'Was this article helpful?' })
  @IsBoolean()
  helpful: boolean;

  @ApiPropertyOptional({ example: 'Clear instructions, worked for me' })
  @IsOptional()
  @IsString()
  comment?: string;
}
