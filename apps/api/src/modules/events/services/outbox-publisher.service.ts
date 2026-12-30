/**
 * OutboxPublisher — background job that reads pending outbox events and
 * publishes them to RabbitMQ with retry and dead-letter handling.
 *
 * Runs as a NestJS interval (every 10 seconds by default). For each pending
 * event, it publishes to the exchange and marks the event as published.
 * If publishing fails, it increments the attempt count and stores the error.
 * Events that exceed maxAttempts are marked as failed.
 *
 * This provides at-least-once delivery: an event may be published more than
 * once if the publisher crashes after publishing but before marking as
 * published. Consumers should be idempotent.
 */
import {
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as amqplib from 'amqplib';
import { OutboxEvent } from '../entities/outbox-event.entity';
import { ConfigService } from '@nestjs/config';

const EXCHANGE = 'itsm.events';
const PUBLISH_INTERVAL_MS = 10_000;
const BATCH_SIZE = 50;

@Injectable()
export class OutboxPublisher implements OnModuleInit {
  private readonly logger = new Logger(OutboxPublisher.name);
  private connection: amqplib.Connection | null = null;
  private channel: amqplib.Channel | null = null;
  private publishing = false;

  constructor(
    @InjectRepository(OutboxEvent)
    private outboxRepo: Repository<OutboxEvent>,
    private config: ConfigService
  ) {}

  async onModuleInit() {
    // Delay initial connection to allow RabbitMQ to start
    setTimeout(() => this.connect(), 5_000);

    // Run publisher loop every PUBLISH_INTERVAL_MS
    setInterval(() => this.processPendingEvents(), PUBLISH_INTERVAL_MS);
  }

  private async connect() {
    try {
      const url = this.config.get('rabbitmq.url');
      this.connection = (await amqplib.connect(url)) as unknown as amqplib.Connection;
      this.channel = await (this.connection as any).createChannel();
      await this.channel!.assertExchange(EXCHANGE, 'topic', { durable: true });
      this.logger.log('📡 OutboxPublisher connected to RabbitMQ');
    } catch (error) {
      this.logger.debug(
        `OutboxPublisher: RabbitMQ not available: ${(error as Error).message}`
      );
    }
  }

  /**
   * Process all pending outbox events.
   */
  async processPendingEvents() {
    if (this.publishing) return;
    this.publishing = true;

    try {
      const pending = await this.outboxRepo.find({
        where: { status: 'pending' },
        order: { createdAt: 'ASC' },
        take: BATCH_SIZE,
      });

      for (const event of pending) {
        await this.publishEvent(event);
      }
    } catch (error) {
      this.logger.error(`OutboxPublisher error: ${(error as Error).message}`);
    } finally {
      this.publishing = false;
    }
  }

  private async publishEvent(event: OutboxEvent) {
    if (!this.channel) {
      // RabbitMQ not available — leave event as pending for next cycle
      return;
    }

    try {
      await this.channel.publish(
        EXCHANGE,
        event.eventType,
        Buffer.from(JSON.stringify(event.payload)),
        {
          persistent: true,
          timestamp: event.createdAt.getTime(),
          headers: {
            tenant_id: event.tenantId ?? '',
            aggregate_type: event.aggregateType,
            aggregate_id: event.aggregateId,
          },
        }
      );

      // Mark as published
      event.status = 'published';
      event.publishedAt = new Date();
      await this.outboxRepo.save(event);

      this.logger.log(
        `Outbox event published: ${event.eventType} (${event.id})`
      );
    } catch (error: any) {
      event.attempts += 1;
      event.lastError = error.message;

      if (event.attempts >= event.maxAttempts) {
        event.status = 'failed';
        this.logger.error(
          `Outbox event failed after ${event.attempts} attempts: ${event.eventType} (${event.id}): ${error.message}`
        );
      } else {
        this.logger.warn(
          `Outbox event publish attempt ${event.attempts} failed: ${event.eventType} (${event.id}): ${error.message}`
        );
      }

      await this.outboxRepo.save(event);
    }
  }
}
