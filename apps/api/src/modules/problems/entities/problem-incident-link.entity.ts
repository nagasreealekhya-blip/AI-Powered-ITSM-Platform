/**
 * ProblemIncidentLink — many-to-many join between problems and incidents.
 * Links incidents to their root-cause problem.
 */
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Problem } from './problem.entity';
import { Ticket } from '../../incidents/entities/ticket.entity';
import { User } from '../../auth/entities/user.entity';

@Entity('problem_incident_links')
export class ProblemIncidentLink {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'problem_id', type: 'uuid' })
  problemId: string;

  @Column({ name: 'incident_id', type: 'uuid' })
  incidentId: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'linked_at', type: 'timestamptz' })
  linkedAt: Date;

  @Column({ name: 'linked_by', type: 'uuid' })
  linkedById: string;

  @Column({ name: 'link_reason', type: 'text', nullable: true })
  linkReason?: string;

  // Relations
  @ManyToOne(() => Problem)
  @JoinColumn({ name: 'problem_id' })
  problem?: Problem;

  @ManyToOne(() => Ticket)
  @JoinColumn({ name: 'incident_id' })
  incident?: Ticket;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'linked_by' })
  linkedBy?: User;
}
