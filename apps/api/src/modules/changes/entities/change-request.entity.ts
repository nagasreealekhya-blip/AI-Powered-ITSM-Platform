/**
 * ChangeRequest entity — change request lifecycle with approval workflow.
 * Lifecycle: draft → submitted → approved/rejected → implemented/closed/failed
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { ChangeApproval } from './change-approval.entity';
import { ChangeType, ChangeRisk, ChangeStatus } from '../enums/';

@Entity('change_requests')
export class ChangeRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'change_number', type: 'varchar', length: 50 })
  changeNumber: string;

  @Column({ type: 'varchar', length: 500 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({
    type: 'varchar',
    length: 50,
  })
  type: ChangeType; // standard, normal, emergency

  @Column({
    type: 'varchar',
    length: 50,
  })
  risk: ChangeRisk; // low, medium, high, critical

  @Column({
    type: 'varchar',
    length: 50,
  })
  impact: string; // low, medium, high, critical

  @Column({ type: 'text' })
  rollbackPlan: string;

  @Column({ name: 'planned_start', type: 'timestamptz' })
  plannedStart: Date;

  @Column({ name: 'planned_end', type: 'timestamptz' })
  plannedEnd: Date;

  @Column({ name: 'actual_start', type: 'timestamptz', nullable: true })
  actualStart?: Date;

  @Column({ name: 'actual_end', type: 'timestamptz', nullable: true })
  actualEnd?: Date;

  @Column({
    type: 'varchar',
    length: 50,
    default: ChangeStatus.DRAFT,
  })
  status: ChangeStatus;

  @Column({ name: 'requested_by', type: 'uuid' })
  requestedById: string;

  @Column({ name: 'change_manager_id', type: 'uuid', nullable: true })
  changeManagerId?: string;

  @Column({ name: 'cab_approved', type: 'boolean', default: false })
  cabApproved: boolean;

  @Column({ name: 'cab_approved_at', type: 'timestamptz', nullable: true })
  cabApprovedAt?: Date;

  @Column({ name: 'cab_approved_by', type: 'uuid', nullable: true })
  cabApprovedById?: string;

  @Column({ name: 'post_implementation_review', type: 'text', nullable: true })
  postImplementationReview?: string;

  @Column({ name: 'lessons_learned', type: 'text', nullable: true })
  lessonsLearned?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;

  // Relations
  @ManyToOne(() => User)
  @JoinColumn({ name: 'requested_by' })
  requestedBy?: User;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'change_manager_id' })
  changeManager?: User;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'cab_approved_by' })
  cabApprovedBy?: User;

  @OneToMany(() => ChangeApproval, (approval) => approval.changeRequest)
  approvals?: ChangeApproval[];

  get isEmergency(): boolean {
    return this.type === ChangeType.EMERGENCY;
  }

  get requiresCabApproval(): boolean {
    return this.type === ChangeType.NORMAL || this.type === ChangeType.EMERGENCY;
  }

  get durationHours(): number {
    if (!this.actualEnd || !this.actualStart) return 0;
    return (this.actualEnd.getTime() - this.actualStart.getTime()) / (1000 * 60 * 60);
  }
}
