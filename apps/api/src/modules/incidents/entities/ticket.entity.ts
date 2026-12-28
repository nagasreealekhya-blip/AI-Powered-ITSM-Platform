/**
 * Ticket entity — core incident record.
 * Multi-tenant aware with SLA tracking, AI suggestions, and soft delete.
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
  DeleteDateColumn,
} from 'typeorm';
import { TicketStatus } from './enums/ticket-status.enum';
import { TicketPriority } from './ticket-priority.entity';
import { TicketCategory } from './ticket-category.entity';
import { User } from '../auth/entities/user.entity';
import { TicketComment } from './ticket-comment.entity';
import { TicketAttachment } from './ticket-attachment.entity';
import { TicketAudit } from './ticket-audit.entity';

@Entity('tickets')
export class Ticket {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'ticket_number', type: 'varchar', length: 50 })
  ticketNumber: string;

  @Column({ type: 'varchar', length: 500 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'requester_id', type: 'uuid' })
  requesterId: string;

  @Column({ name: 'assignee_id', type: 'uuid', nullable: true })
  assigneeId?: string;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId?: string;

  @Column({ name: 'priority_id', type: 'uuid', nullable: true })
  priorityId?: string;

  @Column({
    type: 'varchar',
    length: 50,
    default: TicketStatus.NEW,
  })
  status: TicketStatus;

  @Column({ name: 'source', type: 'varchar', length: 50, default: 'portal' })
  source: string;

  @Column({ name: 'sla_due_at', type: 'timestamptz', nullable: true })
  slaDueAt?: Date;

  @Column({ name: 'sla_breached_at', type: 'timestamptz', nullable: true })
  slaBreachedAt?: Date;

  @Column({ name: 'sla_paused_at', type: 'timestamptz', nullable: true })
  slaPausedAt?: Date;

  @Column({
    name: 'sla_paused_duration_minutes',
    type: 'int',
    default: 0,
  })
  slaPausedDurationMinutes: number;

  @Column({ name: 'ai_confidence', type: 'jsonb', default: '{}' })
  aiConfidence: Record<string, number>;

  @Column({ name: 'ai_requires_confirmation', type: 'boolean', default: true })
  aiRequiresConfirmation: boolean;

  @Column({ name: 'related_problem_id', type: 'uuid', nullable: true })
  relatedProblemId?: string;

  @Column({ name: 'related_change_id', type: 'uuid', nullable: true })
  relatedChangeId?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt?: Date;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt?: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;

  // Relations
  @ManyToOne(() => TicketPriority)
  @JoinColumn({ name: 'priority_id' })
  priority?: TicketPriority;

  @ManyToOne(() => TicketCategory)
  @JoinColumn({ name: 'category_id' })
  category?: TicketCategory;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'requester_id' })
  requester?: User;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'assignee_id' })
  assignee?: User;

  @OneToMany(() => TicketComment, (comment) => comment.ticket)
  comments?: TicketComment[];

  @OneToMany(() => TicketAttachment, (attachment) => attachment.ticket)
  attachments?: TicketAttachment[];

  @OneToMany(() => TicketAudit, (audit) => audit.ticket)
  audit?: TicketAudit[];

  get isSlaBreached(): boolean {
    if (this.slaBreachedAt) return true;
    if (!this.slaDueAt) return false;
    return new Date() > this.slaDueAt;
  }

  get isSlaAtRisk(): boolean {
    if (!this.slaDueAt || this.slaBreachedAt) return false;
    const now = new Date();
    const warningThreshold = new Date(
      this.slaDueAt.getTime() - 20 * 60 * 1000,
    ); // 20 min before breach
    return now > warningThreshold && now < this.slaDueAt;
  }
}
