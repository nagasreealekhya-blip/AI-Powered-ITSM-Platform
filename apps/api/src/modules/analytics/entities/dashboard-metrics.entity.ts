/**
 * DashboardMetrics entity — pre-aggregated executive dashboard metrics.
 * Computed periodically and cached for fast dashboard loading.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('dashboard_metrics')
export class DashboardMetrics {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'metric_date', type: 'date' })
  metricDate: Date;

  @Column({ name: 'total_tickets', type: 'int', default: 0 })
  totalTickets: number;

  @Column({ name: 'open_tickets', type: 'int', default: 0 })
  openTickets: number;

  @Column({ name: 'closed_tickets', type: 'int', default: 0 })
  closedTickets: number;

  @Column({ name: 'resolved_tickets', type: 'int', default: 0 })
  resolvedTickets: number;

  @Column({ name: 'breached_tickets', type: 'int', default: 0 })
  breachedTickets: number;

  @Column({ name: 'sla_compliance_percent', type: 'numeric', default: 0 })
  slaCompliancePercent: number;

  @Column({ name: 'avg_resolution_hours', type: 'numeric', default: 0 })
  avgResolutionHours: number;

  @Column({ name: 'avg_response_hours', type: 'numeric', default: 0 })
  avgResponseHours: number;

  @Column({ name: 'ticket_volume_by_priority', type: 'jsonb', default: '{}' })
  ticketVolumeByPriority: Record<string, number>;

  @Column({ name: 'ticket_volume_by_category', type: 'jsonb', default: '{}' })
  ticketVolumeByCategory: Record<string, number>;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
