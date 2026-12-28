/**
 * ServiceRequestResponseDto — response shape for service requests.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ServiceRequestStatus } from '../enums/service-request-status.enum';

export class ServiceRequestResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'uuid' })
  serviceId: string;

  @ApiProperty({ example: 'New Laptop Request' })
  serviceName: string;

  @ApiProperty({ example: { laptopModel: 'MacBook Pro' } })
  formData: Record<string, unknown>;

  @ApiProperty({ enum: ServiceRequestStatus, example: 'submitted' })
  status: ServiceRequestStatus;

  @ApiProperty({ example: { id: 'uuid', name: 'Samira Patel' } })
  requester: Record<string, unknown>;

  @ApiPropertyOptional({ example: { id: 'uuid', name: 'Maya Chen' } })
  approvedBy?: Record<string, unknown> | null;

  @ApiPropertyOptional({ example: '2026-12-27T10:00:00Z' })
  approvedAt?: string | null;

  @ApiPropertyOptional({ example: 'Budget not approved' })
  rejectionReason?: string | null;

  @ApiPropertyOptional({ example: 'Ordered and delivered' })
  fulfillmentNotes?: string | null;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}
