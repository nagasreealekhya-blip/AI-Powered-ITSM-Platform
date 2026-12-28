/**
 * ApproveChangeDto — DTO for approving or rejecting a change request.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsEnum } from 'class-validator';
import { ApprovalDecision } from '../entities/change-approval.entity';

export class ApproveChangeDto {
  @ApiProperty({ enum: ApprovalDecision, example: 'approved' })
  @IsEnum(ApprovalDecision)
  decision: ApprovalDecision;

  @ApiPropertyOptional({ example: 'Approved for maintenance window' })
  @IsOptional()
  @IsString()
  comments?: string;
}
