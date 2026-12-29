/**
 * CreateServiceDto — DTO for creating a new service catalog offering.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength, IsOptional, IsBoolean, IsObject } from 'class-validator';

export class CreateServiceDto {
  @ApiProperty({ example: 'New Laptop Request' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name: string;

  @ApiProperty({ example: 'Request a new laptop for a new hire or replacement' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({ example: 'Hardware' })
  @IsString()
  @IsNotEmpty()
  category: string;

  @ApiProperty({ example: 'Desktop Support Team' })
  @IsString()
  @IsNotEmpty()
  fulfillmentGroup: string;

  @ApiPropertyOptional({ example: 'IT-1000' })
  @IsOptional()
  @IsString()
  costCenter?: string;

  @ApiPropertyOptional({
    example: {
      fields: [
        {
          name: 'laptopModel',
          type: 'select',
          options: ['MacBook Pro', 'Dell XPS'],
          required: true,
        },
      ],
    },
    description: 'Dynamic form schema defining fields requesters must fill',
  })
  @IsOptional()
  @IsObject()
  formSchema?: Record<string, unknown>;

  @ApiPropertyOptional({ example: true, default: false })
  @IsOptional()
  @IsBoolean()
  requiresApproval?: boolean;
}
