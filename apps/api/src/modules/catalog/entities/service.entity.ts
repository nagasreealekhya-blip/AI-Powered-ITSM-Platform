/**
 * Service entity — service catalog offering.
 * Defines what services end users can request (laptop, access, software, etc.)
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
} from 'typeorm';
import { ServiceRequest } from './service-request.entity';

@Entity('services')
export class Service {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  slug: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'varchar', length: 100 })
  category: string;

  @Column({ name: 'fulfillment_group', type: 'varchar', length: 200 })
  fulfillmentGroup: string;

  @Column({ name: 'cost_center', type: 'varchar', length: 100, nullable: true })
  costCenter?: string;

  @Column({ name: 'form_schema', type: 'jsonb', default: '{}' })
  formSchema: Record<string, unknown>; // Dynamic form fields definition

  @Column({ name: 'requires_approval', type: 'boolean', default: false })
  requiresApproval: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;

  @OneToMany(() => ServiceRequest, (sr) => sr.service)
  requests?: ServiceRequest[];

  get formFields(): Record<string, unknown>[] {
    return Array.isArray(this.formSchema?.fields) ? this.formSchema.fields : [];
  }
}
