/**
 * Problem entity — root cause analysis for recurring incidents.
 * Lifecycle: open → investigating → known_error → closed
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
} from 'typeorm';
import { User } from '../auth/entities/user.entity';
import { Ticket } from '../incidents/entities/ticket.entity';
import { KnownError } from './known-error.entity';
import { ProblemIncidentLink } from './problem-incident-link.entity';

@Entity('problems')
export class Problem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'problem_number', type: 'varchar', length: 50 })
  problemNumber: string;

  @Column({ type: 'varchar', length: 500 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'root_cause', type: 'text', nullable: true })
  rootCause?: string;

  @Column({ name: 'workaround', type: 'text', nullable: true })
  workaround?: string;

  @Column({
    type: 'varchar',
    length: 50,
    default: 'open',
  })
  status: string; // open, investigating, known_error, closed

  @Column({ name: 'severity', type: 'varchar', length: 50, nullable: true })
  severity?: string; // low, medium, high, critical

  @Column({ name: 'created_by', type: 'uuid' })
  createdById: string;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt?: Date;

  @Column({ name: 'closed_at', type: 'timestamptz', nullable: true })
  closedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt?: Date;

  // Relations
  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdBy?: User;

  @OneToMany(() => ProblemIncidentLink, (link) => link.problem)
  incidentLinks?: ProblemIncidentLink[];

  @OneToMany(() => KnownError, (ke) => ke.problem)
  knownError?: KnownError;

  get linkedIncidentCount(): number {
    return this.incidentLinks?.length ?? 0;
  }

  get isKnownError(): boolean {
    return this.status === 'known_error';
  }
}
