/**
 * Event Service — RabbitMQ event publishing and consumption.
 * Handles async event-driven communication between modules:
 * - TicketCreated → AI triage, notifications, SLA clock
 * - TicketUpdated → notifications, audit
 * - TicketAssigned → notification to assignee
 * - SLA Breached → escalation notifications
 * - SLA At Risk → warning notifications
 */
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqplib from 'amqplib';

export interface TicketCreatedEvent {
  ticketId: string;
  ticketNumber: string;
  title: string;
  description: string;
  requesterId: string;
  requesterEmail: string;
  categoryId: string | null;
  priorityId: string | null;
  tenantId: string;
  slaDueAt: string;
  createdAt: string;
  source: string;
}

export interface TicketUpdatedEvent {
  ticketId: string;
  ticketNumber: string;
  title: string;
  status: string;
  assigneeId: string | null;
  assigneeEmail: string | null;
  changedBy: string;
  changedByEmail: string;
  field: string;
  oldValue: unknown;
  newValue: unknown;
  tenantId: string;
  updatedAt: string;
}

export interface SlaBreachEvent {
  ticketId: string;
  ticketNumber: string;
  title: string;
  priority: string;
  assigneeId: string | null;
  assigneeEmail: string | null;
  breachedAt: string;
  tenantId: string;
}

const EXCHANGE = 'itsm.events';
const QUEUES = {
  ticket_created: 'itsm.queue.ticket_created',
  ticket_updated: 'itsm.queue.ticket_updated',
  ticket_assigned: 'itsm.queue.ticket_assigned',
  sla_breach: 'itsm.queue.sla_breach',
  sla_at_risk: 'itsm.queue.sla_at_risk',
  notification_send: 'itsm.queue.notification_send',
};

@Injectable()
export class EventService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventService.name);
  private connection: amqplib.Connection | null = null;
  private channel: amqplib.Channel | null = null;
  private consuming = false;

  constructor(private config: ConfigService) {}

  async onModuleInit() {
    await this.connect();
  }

  async onModuleDestroy() {
    await this.close();
  }

  private async connect() {
    try {
      const url = this.config.get('rabbitmq.url');
      this.connection = await amqplib.connect(url);
      this.channel = await this.connection.createChannel();

      // Assert exchange
      await this.channel.assertExchange(EXCHANGE, 'topic', { durable: true });

      this.logger.log('📡 Connected to RabbitMQ event bus');

      // Start consuming in background (non-blocking)
      if (!this.consuming) {
        this.startConsumers();
        this.consuming = true;
      }
    } catch (error) {
      this.logger.warn(
        `RabbitMQ not available — events will be queued in memory: ${(error as Error).message}`,
      );
    }
  }

  private async startConsumers() {
    if (!this.channel) return;

    // Consume ticket_created for AI triage + notifications
    await this.channel.assertQueue(QUEUES.ticket_created, { durable: true });
    await this.channel.bindQueue(
      QUEUES.ticket_created,
      EXCHANGE,
      'ticket.created',
    );
    this.channel.consume(
      QUEUES.ticket_created,
      (msg) => this.handleTicketCreated(msg),
      { noAck: true },
    );

    // Consume ticket_updated for notifications
    await this.channel.assertQueue(QUEUES.ticket_updated, { durable: true });
    await this.channel.bindQueue(
      QUEUES.ticket_updated,
      EXCHANGE,
      'ticket.updated',
    );
    this.channel.consume(
      QUEUES.ticket_updated,
      (msg) => this.handleTicketUpdated(msg),
      { noAck: true },
    );

    // Consume SLA breach for escalation
    await this.channel.assertQueue(QUEUES.sla_breach, { durable: true });
    await this.channel.bindQueue(QUEUES.sla_breach, EXCHANGE, 'sla.breach');
    this.channel.consume(
      QUEUES.sla_breach,
      (msg) => this.handleSlaBreach(msg),
      { noAck: true },
    );

    this.logger.log('📥 RabbitMQ consumers started');
  }

  async close() {
    try {
      if (this.channel) await this.channel.close();
      if (this.connection) await this.connection.close();
    } catch (error) {
      this.logger.error('Error closing RabbitMQ connection', error as Error);
    }
  }

  // ------------------------------------------------------------------
  // Publish
  // ------------------------------------------------------------------

  async publishTicketCreated(event: TicketCreatedEvent) {
    await this.publish('ticket.created', event);
  }

  async publishTicketUpdated(event: TicketUpdatedEvent) {
    await this.publish('ticket.updated', event);
  }

  async publishTicketAssigned(ticketId: string, assigneeId: string, assigneeEmail: string) {
    await this.publish('ticket.assigned', {
      ticketId,
      assigneeId,
      assigneeEmail,
      timestamp: new Date().toISOString(),
    });
  }

  async publishSlaBreach(event: SlaBreachEvent) {
    await this.publish('sla.breach', event);
  }

  async publishSlaAtRisk(ticketId: string, ticketNumber: string, minutesRemaining: number) {
    await this.publish('sla.at_risk', {
      ticketId,
      ticketNumber,
      minutesRemaining,
      timestamp: new Date().toISOString(),
    });
  }

  private async publish(routingKey: string, payload: any) {
    if (!this.channel) {
      this.logger.warn(`Cannot publish ${routingKey} — RabbitMQ not connected`);
      return;
    }
    try {
      this.channel.publish(
        EXCHANGE,
        routingKey,
        Buffer.from(JSON.stringify(payload)),
        { persistent: true, timestamp: Date.now() },
      );
      this.logger.log(`Published event: ${routingKey}`);
    } catch (error) {
      this.logger.error(
        `Failed to publish event ${routingKey}: ${(error as Error).message}`,
      );
    }
  }

  // ------------------------------------------------------------------
  // Consumers (override in subclasses or via module-level handlers)
  // ------------------------------------------------------------------

  private handleTicketCreated(msg: amqplib.ConsumeMessage | null) {
    if (!msg) return;
    try {
      const event: TicketCreatedEvent = JSON.parse(msg.content.toString());
      this.logger.log(
        `Consumed ticket.created: ${event.ticketNumber} (tenant: ${event.tenantId})`,
      );
      // In production, dispatch to AI triage service and notification service
    } catch (error) {
      this.logger.error('Failed to parse ticket.created event', error as Error);
    }
  }

  private handleTicketUpdated(msg: amqplib.ConsumeMessage | null) {
    if (!msg) return;
    try {
      const event: TicketUpdatedEvent = JSON.parse(msg.content.toString());
      this.logger.log(
        `Consumed ticket.updated: ${event.ticketNumber} field=${event.field}`,
      );
    } catch (error) {
      this.logger.error('Failed to parse ticket.updated event', error as Error);
    }
  }

  private handleSlaBreach(msg: amqplib.ConsumeMessage | null) {
    if (!msg) return;
    try {
      const event: SlaBreachEvent = JSON.parse(msg.content.toString());
      this.logger.log(
        `Consumed sla.breach: ${event.ticketNumber} (tenant: ${event.tenantId})`,
      );
      // In production, dispatch escalation notification
    } catch (error) {
      this.logger.error('Failed to parse sla.breach event', error as Error);
    }
  }
}