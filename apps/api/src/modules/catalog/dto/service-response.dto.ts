/**
 * ServiceResponseDto — response shape for service catalog offerings.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ServiceResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  tenantId: string;

  @ApiProperty({ example: 'New Laptop Request' })
  name: string;

  @ApiProperty({ example: 'new-laptop-request' })
  slug: string;

  @ApiProperty({ example: 'Request a new laptop for a new hire or replacement' })
  description: string;

  @ApiProperty({ example: 'Hardware' })
  category: string;

  @ApiProperty({ example: 'Desktop Support Team' })
  fulfillmentGroup: string;

  @ApiPropertyOptional({ example: 'IT-1000' })
  costCenter?: string | null;

  @ApiProperty({ example: { fields: [] } })
  formSchema: Record<string, unknown>;

  @ApiProperty({ example: false })
  requiresApproval: boolean;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}
