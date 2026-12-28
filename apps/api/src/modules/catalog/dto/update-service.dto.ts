/**
 * UpdateServiceDto — DTO for updating a service (partial).
 */
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  MaxLength,
  IsBoolean,
  IsObject,
} from 'class-validator';

export class UpdateServiceDto {
  @ApiPropertyOptional({ example: 'New Laptop Request' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ example: 'Updated description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'Hardware' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: 'Desktop Support Team' })
  @IsOptional()
  @IsString()
  fulfillmentGroup?: string;

  @ApiPropertyOptional({ example: 'IT-1000' })
  @IsOptional()
  @IsString()
  costCenter?: string;

  @ApiPropertyOptional({ example: { fields: [] } })
  @IsOptional()
  @IsObject()
  formSchema?: Record<string, unknown>;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  requiresApproval?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
