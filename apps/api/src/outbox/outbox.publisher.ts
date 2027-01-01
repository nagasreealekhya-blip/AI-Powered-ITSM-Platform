import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { signPayload } from './webhook.security';

const MAX_ATTEMPTS = 10;

/**
 * Polls the outbox and delivers events to subscribed webhook endpoints with
 * HMAC signing, per-endpoint delivery records and exponential backoff. An
 * event is only marked PUBLISHED once every matching endpoint accepts it;
 * otherwise it stays PENDING and is retried after `availableAt`.
 *
 * In a scaled deployment this relay would run as a separate worker / broker
 * consumer.
 */
@Injectable()
export class OutboxPublisher implements OnModuleInit {
  private readonly logger = new Logger(OutboxPublisher.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      this.tick().catch((err) => this.logger.warn(`Outbox tick failed: ${err.message}`));
    }, 5000);
    this.timer.unref?.();
  }

  private async tick(): Promise<void> {
    const now = new Date();
    const events = await this.prisma.outboxEvent.findMany({
      where: {
        status: 'PENDING',
        OR: [{ availableAt: null }, { availableAt: { lte: now } }],
      },
      orderBy: { createdAt: 'asc' },
      take: 25,
    });
    if (!events.length) return;

    for (const event of events) {
      try {
        const allDelivered = await this.deliverWebhooks(event);
        if (allDelivered) {
          await this.prisma.outboxEvent.update({
            where: { id: event.id },
            data: { status: 'PUBLISHED', publishedAt: new Date(), attempts: { increment: 1 }, lastError: null },
          });
        } else {
          await this.scheduleRetry(event, 'One or more webhook endpoints rejected or failed the delivery');
        }
      } catch (err) {
        await this.scheduleRetry(event, (err as Error).message);
      }
    }
  }

  private async scheduleRetry(event: { id: string; attempts: number }, message: string): Promise<void> {
    const attempts = event.attempts + 1;
    const exhausted = attempts >= MAX_ATTEMPTS;
    const backoffMs = Math.min(60_000, 2 ** attempts * 1000);
    await this.prisma.outboxEvent.update({
      where: { id: event.id },
      data: exhausted
        ? { attempts, status: 'FAILED', lastError: message.slice(0, 1000) }
        : { attempts, lastError: message.slice(0, 1000), availableAt: new Date(Date.now() + backoffMs) },
    });
    if (exhausted) this.logger.error(`Outbox event ${event.id} failed after ${MAX_ATTEMPTS} attempts`);
  }

  private eventMatches(rawEvents: string | null, eventType: string): boolean {
    if (!rawEvents) return true;
    try {
      const list = JSON.parse(rawEvents) as string[];
      return !list.length || list.includes('*') || list.includes(eventType);
    } catch {
      return true;
    }
  }

  /** Deliver to every matching endpoint. Returns true only if all accepted. */
  private async deliverWebhooks(event: any): Promise<boolean> {
    const endpoints = await this.prisma.webhookEndpoint.findMany({
      where: { isActive: true, ...(event.tenantId ? { tenantId: event.tenantId } : {}) },
    });
    const targets = endpoints.filter((ep) => this.eventMatches(ep.events, event.eventType));
    if (!targets.length) return true;

    let allOk = true;

    await Promise.all(
      targets.map(async (ep) => {
        const delivery = await this.prisma.webhookDelivery.create({
          data: {
            endpointId: ep.id,
            eventId: event.id,
            eventType: event.eventType,
            payload: event.payload,
            attempts: 1,
          },
        });

        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 8000);
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'X-ResolveIQ-Event': event.eventType,
            'X-ResolveIQ-Delivery': delivery.id,
          };
          const signature = signPayload(ep.secret, event.payload);
          if (signature) headers['X-ResolveIQ-Signature'] = signature;

          const res = await fetch(ep.url, {
            method: 'POST',
            headers,
            body: event.payload,
            signal: controller.signal,
          });
          clearTimeout(timeout);
          const responseText = await res.text().catch(() => '');

          await this.prisma.webhookDelivery.update({
            where: { id: delivery.id },
            data: {
              statusCode: res.status,
              success: res.ok,
              deliveredAt: res.ok ? new Date() : null,
              response: responseText.slice(0, 2000),
              nextRetryAt: res.ok ? null : new Date(Date.now() + 30_000),
            },
          });
          if (!res.ok) allOk = false;
        } catch (err) {
          await this.prisma.webhookDelivery.update({
            where: { id: delivery.id },
            data: {
              success: false,
              response: (err as Error).message.slice(0, 2000),
              nextRetryAt: new Date(Date.now() + 30_000),
            },
          });
          allOk = false;
        }
      }),
    );

    return allOk;
  }
}
