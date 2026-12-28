/**
 * AgentPerformance entity — per-agent performance metrics.
 * Tracks tickets resolved, resolution time, reopen rate, SLA met.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('agent_performance')
export class AgentPerformance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'agent_id', type: 'uuid' })
  agentId: string;

  @Column({ name: 'metric_date', type: 'date' })
  metricDate: Date;

  @Column({ name: 'tickets_assigned', type: 'int', default: 0 })
  ticketsAssigned: number;

  @Column({ name: 'tickets_resolved', type: 'int', default: 0 })
  ticketsResolved: number;

  @Column({ name: 'tickets_reopened', type: 'int', default: 0 })
  ticketsReopened: number;

  @Column({ name: 'avg_resolution_hours', type: 'numeric', default: 0 })
  avgResolutionHours: number;

  @Column({ name: 'avg_response_hours', type: 'numeric', default: 0 })
  avgResponseHours: number;

  @Column({ name: 'sla_met_count', type: 'int', default: 0 })
  slaMetCount: number;

  @Column({ name: 'sla_breached_count', type: 'int', default: 0 })
  slaBreachedCount: number;

  @Column({ name: 'sla_compliance_percent', type: 'numeric', default: 0 })
  slaCompliancePercent: number;

  @Column({ name: 'reopen_rate_percent', type: 'numeric', default: 0 })
  reopenRatePercent: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
