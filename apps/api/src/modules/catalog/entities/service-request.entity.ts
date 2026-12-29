/**
 * ServiceRequest entity — end user's request for a service.
 * Lifecycle: submitted → approved/rejected → in_fulfillment → completed/cancelled
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Service } from './service.entity';
import { ServiceRequestStatus } from '../enums/service-request-status.enum';

@Entity('service_requests')
export class ServiceRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'service_id', type: 'uuid' })
  serviceId: string;

  @Column({ name: 'requester_id', type: 'uuid' })
  requesterId: string;

  @Column({ name: 'form_data', type: 'jsonb', default: '{}' })
  formData: Record<string, unknown>; // Submitted form values

  @Column({
    type: 'varchar',
    length: 50,
    default: ServiceRequestStatus.SUBMITTED,
  })
  status: ServiceRequestStatus;

  @Column({ name: 'linked_ticket_id', type: 'uuid', nullable: true })
  linkedTicketId?: string;

  @Column({ name: 'approved_by', type: 'uuid', nullable: true })
  approvedById?: string;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt?: Date;

  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason?: string;

  @Column({ name: 'fulfillment_notes', type: 'text', nullable: true })
  fulfillmentNotes?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;

  // Relations
  @ManyToOne(() => Service)
  @JoinColumn({ name: 'service_id' })
  service?: Service;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'requester_id' })
  requester?: User;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'approved_by' })
  approvedBy?: User;

  get isApproved(): boolean {
    return this.status === ServiceRequestStatus.APPROVED;
  }

  get isCompleted(): boolean {
    return this.status === ServiceRequestStatus.COMPLETED;
  }
}
