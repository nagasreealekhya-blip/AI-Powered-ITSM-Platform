/**
 * SLABreach entity — records when a ticket breaches its SLA.
 * Used for breach tracking, escalation, and compliance reporting.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Ticket } from '../../incidents/entities/ticket.entity';
import { SLAPolicy } from './sla-policy.entity';

@Entity('sla_breaches')
export class SLABreach {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'ticket_id', type: 'uuid' })
  ticketId: string;

  @Column({ name: 'policy_id', type: 'uuid' })
  policyId: string;

  @Column({ type: 'varchar', length: 50 })
  breachType: string; // 'response' | 'resolution'

  @Column({ name: 'breached_at', type: 'timestamptz' })
  breachedAt: Date;

  @Column({ name: 'escalated', type: 'boolean', default: false })
  escalated: boolean;

  @Column({ name: 'escalated_at', type: 'timestamptz', nullable: true })
  escalatedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Ticket)
  @JoinColumn({ name: 'ticket_id' })
  ticket?: Ticket;

  @ManyToOne(() => SLAPolicy)
  @JoinColumn({ name: 'policy_id' })
  policy?: SLAPolicy;
}
