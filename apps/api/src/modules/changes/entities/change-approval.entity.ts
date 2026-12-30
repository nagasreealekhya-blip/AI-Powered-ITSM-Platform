/**
 * ChangeApproval entity — approval/rejection decision on a change request.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { ChangeRequest } from './change-request.entity';
import { User } from '../../auth/entities/user.entity';

export enum ApprovalDecision {
  APPROVED = 'approved',
  REJECTED = 'rejected',
  ABSTAINED = 'abstained',
}

@Entity('change_approvals')
export class ChangeApproval {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'change_request_id', type: 'uuid' })
  changeRequestId: string;

  @Column({ name: 'approver_id', type: 'uuid' })
  approverId: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({
    type: 'varchar',
    length: 50,
  })
  decision: string; // approved, rejected, abstained

  @Column({ type: 'text', nullable: true })
  comments?: string;

  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true })
  decidedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  // Relations
  @ManyToOne(() => ChangeRequest)
  @JoinColumn({ name: 'change_request_id' })
  changeRequest?: ChangeRequest;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'approver_id' })
  approver?: User;
}
