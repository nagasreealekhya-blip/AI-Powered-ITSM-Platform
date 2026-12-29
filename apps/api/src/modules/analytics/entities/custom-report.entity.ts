/**
 * CustomReport entity — user-defined custom reports with schedules.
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
import { User } from '../../auth/entities/user.entity';

export enum ReportFormat {
  CSV = 'csv',
  PDF = 'pdf',
}

export enum ReportFrequency {
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
}

@Entity('custom_reports')
export class CustomReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'report_type', type: 'varchar', length: 50 })
  reportType: string; // 'tickets', 'sla', 'agents', 'kb', 'changes'

  @Column({ name: 'filters', type: 'jsonb', default: '{}' })
  filters: Record<string, unknown>;

  @Column({ name: 'format', type: 'varchar', length: 10, default: 'csv' })
  format: ReportFormat;

  @Column({ name: 'frequency', type: 'varchar', length: 20, default: 'weekly' })
  frequency: ReportFrequency;

  @Column({ name: 'recipients', type: 'jsonb', default: '[]' })
  recipients: string[]; // email addresses

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'last_run_at', type: 'timestamptz', nullable: true })
  lastRunAt?: Date;

  @Column({ name: 'next_run_at', type: 'timestamptz', nullable: true })
  nextRunAt?: Date;

  @Column({ name: 'created_by', type: 'uuid' })
  createdById: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  // Relations
  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdBy?: User;
}
