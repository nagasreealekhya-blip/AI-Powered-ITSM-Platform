/**
 * ApproveServiceRequestDto — DTO for approving or rejecting a service request.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';
import { ServiceRequestStatus } from '../enums/service-request-status.enum';

export class ApproveServiceRequestDto {
  @ApiProperty({ enum: ServiceRequestStatus, example: 'approved' })
  @IsEnum(ServiceRequestStatus)
  decision: ServiceRequestStatus.APPROVED | ServiceRequestStatus.REJECTED;

  @ApiPropertyOptional({ example: 'Approved for new hire onboarding' })
  @IsOptional()
  @IsString()
  comments?: string;

  @ApiPropertyOptional({ example: 'Budget not available this quarter' })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
