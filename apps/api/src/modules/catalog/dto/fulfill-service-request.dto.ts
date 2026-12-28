/**
 * FulfillServiceRequestDto — DTO for marking a service request as completed.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength } from 'class-validator';

export class FulfillServiceRequestDto {
  @ApiPropertyOptional({ example: 'Laptop ordered and delivered to user' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  fulfillmentNotes?: string;
}
