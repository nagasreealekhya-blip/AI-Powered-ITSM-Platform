/**
 * ChangeRequestResponseDto — response shape for change request data.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChangeStatus } from '../enums/change-status.enum';

export class ChangeRequestResponseDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({ example: 'CHG-1001' })
  changeNumber: string;

  @ApiProperty({ example: 'Apply security patches to Exchange servers' })
  title: string;

  @ApiProperty({ example: 'Apply cumulative security updates to all Exchange 2019 servers' })
  description: string;

  @ApiProperty({ example: 'normal' })
  type: string;

  @ApiProperty({ example: 'medium' })
  risk: string;

  @ApiProperty({ example: 'medium' })
  impact: string;

  @ApiProperty({ example: 'Rollback patches and restore from snapshot' })
  rollbackPlan: string;

  @ApiProperty({ example: '2026-12-28T02:00:00Z' })
  plannedStart: string;

  @ApiProperty({ example: '2026-12-28T04:00:00Z' })
  plannedEnd: string;

  @ApiPropertyOptional({ example: '2026-12-28T02:15:00Z' })
  actualStart?: string | null;

  @ApiPropertyOptional({ example: '2026-12-28T03:45:00Z' })
  actualEnd?: string | null;

  @ApiProperty({ enum: ChangeStatus, example: 'submitted' })
  status: ChangeStatus;

  @ApiProperty({ example: { id: 'uuid', name: 'Jordan Reyes' } })
  requestedBy: Record<string, unknown>;

  @ApiPropertyOptional({ example: { id: 'uuid', name: 'Maya Chen' } })
  changeManager?: Record<string, unknown> | null;

  @ApiProperty({ example: false })
  cabApproved: boolean;

  @ApiPropertyOptional({ example: '2026-12-27T10:00:00Z' })
  cabApprovedAt?: string | null;

  @ApiPropertyOptional({ example: 'Post-implementation review notes' })
  postImplementationReview?: string | null;

  @ApiPropertyOptional({ example: 'Lessons learned from this change' })
  lessonsLearned?: string | null;

  @ApiProperty({ type: [Object] })
  approvals: Array<{
    id: string;
    approver: Record<string, unknown>;
    decision: string;
    comments?: string;
    decidedAt?: string;
    createdAt: string;
  }>;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-12-27T09:00:00Z' })
  updatedAt: string;
}
