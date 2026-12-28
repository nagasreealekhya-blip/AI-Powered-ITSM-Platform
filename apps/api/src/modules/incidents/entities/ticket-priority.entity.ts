/**
 * TicketPriority entity — priority levels with SLA targets.
 * P1 = Critical, P2 = High, P3 = Medium, P4 = Low.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('ticket_priorities')
export class TicketPriority {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ type: 'varchar', length: 50 })
  name: string;

  @Column({ type: 'int' })
  level: number;

  @Column({ name: 'sla_response_minutes', type: 'int' })
  slaResponseMinutes: number;

  @Column({ name: 'sla_resolution_minutes', type: 'int' })
  slaResolutionMinutes: number;

  @Column({ type: 'varchar', length: 10 })
  color: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
