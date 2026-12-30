/**
 * OutboxService — saves events to the outbox table within the same
 * transaction as business logic.
 *
 * Use this instead of EventService.publish*() when you need guaranteed
 * event delivery. The event is persisted to outbox_events in the same
 * transaction as your business data. The OutboxPublisher then publishes
 * it to RabbitMQ and marks it as published.
 */
import {
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryRunner, Repository } from 'typeorm';
import { OutboxEvent } from '../entities/outbox-event.entity';

@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);

  constructor(
    @InjectRepository(OutboxEvent)
    private outboxRepo: Repository<OutboxEvent>,
    private dataSource: DataSource
  ) {}

  /**
   * Save an event to the outbox within the provided query runner's transaction.
   * Use this when you already have a transaction (e.g., within another service's
   * query runner).
   */
  async saveEventInTransaction(
    queryRunner: QueryRunner,
    event: {
      aggregateType: string;
      aggregateId: string;
      eventType: string;
      payload: Record<string, unknown>;
      tenantId?: string | null;
    }
  ): Promise<void> {
    const outboxEvent = this.outboxRepo.create({
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      eventType: event.eventType,
      payload: event.payload,
      tenantId: event.tenantId ?? null,
      status: 'pending',
      attempts: 0,
      maxAttempts: 10,
    });

    await queryRunner.manager.save(outboxEvent);
    this.logger.log(
      `Outbox event saved: ${event.eventType} for ${event.aggregateType}:${event.aggregateId}`
    );
  }

  /**
   * Save an event to the outbox in its own transaction.
   * Use this when you don't have an existing transaction.
   */
  async saveEvent(event: {
    aggregateType: string;
    aggregateId: string;
    eventType: string;
    payload: Record<string, unknown>;
    tenantId?: string | null;
  }): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await this.saveEventInTransaction(queryRunner, event);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
