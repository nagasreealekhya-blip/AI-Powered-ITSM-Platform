/**
 * Escalation entity — defines escalation levels and notification rules
 * for SLA breaches, per tenant.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('escalations')
export class Escalation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'int' })
  level: number; // 1 = first escalation, 2 = second, etc.

  @Column({ name: 'notify_role', type: 'varchar', length: 100 })
  notifyRole: string; // 'manager', 'service_desk_manager', 'director'

  @Column({ name: 'delay_minutes', type: 'int' })
  delayMinutes: number; // minutes after breach to escalate

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
