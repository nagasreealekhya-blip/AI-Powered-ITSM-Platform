/**
 * SLAPolicy entity — defines response and resolution SLA targets
 * per priority + category combination, per tenant.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TicketPriority } from '../../incidents/entities/ticket-priority.entity';
import { TicketCategory } from '../../incidents/entities/ticket-category.entity';

@Entity('sla_policies')
export class SLAPolicy {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ name: 'priority_id', type: 'uuid', nullable: true })
  priorityId?: string;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId?: string;

  @Column({ name: 'response_minutes', type: 'int' })
  responseMinutes: number;

  @Column({ name: 'resolution_minutes', type: 'int' })
  resolutionMinutes: number;

  @Column({ name: 'business_hours_only', type: 'boolean', default: true })
  businessHoursOnly: boolean;

  @Column({ name: 'escalation_minutes', type: 'int', default: 60 })
  escalationMinutes: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => TicketPriority)
  @JoinColumn({ name: 'priority_id' })
  priority?: TicketPriority;

  @ManyToOne(() => TicketCategory)
  @JoinColumn({ name: 'category_id' })
  category?: TicketCategory;

  get appliesToAllPriorities(): boolean {
    return !this.priorityId;
  }

  get appliesToAllCategories(): boolean {
    return !this.categoryId;
  }
}
