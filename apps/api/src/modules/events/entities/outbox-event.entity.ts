/**
 * OutboxEvent entity — transactional outbox for reliable event publishing.
 *
 * Events are saved to this table in the same transaction as business data.
 * The OutboxPublisher reads pending events and publishes them to RabbitMQ,
 * marking them as published after successful delivery.
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export type OutboxEventStatus = 'pending' | 'published' | 'failed';

@Entity('outbox_events')
export class OutboxEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  aggregateType: string;

  @Column({ type: 'uuid' })
  aggregateId: string;

  @Column({ type: 'varchar', length: 100 })
  eventType: string;

  @Column('jsonb')
  payload: Record<string, unknown>;

  @Column({ type: 'uuid', nullable: true })
  tenantId: string | null;

  @Column({
    type: 'varchar',
    length: 20,
    default: 'pending',
  })
  status: OutboxEventStatus;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'int', default: 10 })
  maxAttempts: number;

  @Column({ type: 'text', nullable: true })
  lastError: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;
}
