import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

/**
 * Polls the outbox and (a) marks events published and (b) delivers them to
 * subscribed webhook endpoints with exponential backoff. In a scaled
 * deployment this relay would be a separate worker / message broker consumer.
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
    const events = await this.prisma.outboxEvent.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: 25,
    });
    if (!events.length) return;

    for (const event of events) {
      try {
        await this.deliverWebhooks(event.eventType, event.payload, event.tenantId);
        await this.prisma.outboxEvent.update({
          where: { id: event.id },
          data: { status: 'PUBLISHED', publishedAt: new Date(), attempts: { increment: 1 } },
        });
      } catch (err) {
        const attempts = event.attempts + 1;
        await this.prisma.outboxEvent.update({
          where: { id: event.id },
          data: {
            attempts,
            lastError: (err as Error).message.slice(0, 1000),
            availableAt: new Date(Date.now() + Math.min(60_000, 2 ** attempts * 1000)),
            status: attempts >= 10 ? 'FAILED' : 'PENDING',
          },
        });
      }
    }
  }

  private async deliverWebhooks(eventType: string, payload: string, tenantId?: string | null) {
    const endpoints = await this.prisma.webhookEndpoint.findMany({
      where: { isActive: true, ...(tenantId ? { tenantId } : {}) },
    });

    await Promise.all(
      endpoints
        .filter((ep) => {
          if (!ep.events) return true;
          try {
            const list = JSON.parse(ep.events) as string[];
            return !list.length || list.includes('*') || list.includes(eventType);
          } catch {
            return true;
          }
        })
        .map(async (ep) => {
          const delivery = await this.prisma.webhookDelivery.create({
            data: { endpointId: ep.id, eventType, payload, attempts: 1 },
          });
          try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 8000);
            const res = await fetch(ep.url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-ResolveIQ-Event': eventType },
              body: payload,
              signal: controller.signal,
            });
            clearTimeout(timeout);
            await this.prisma.webhookDelivery.update({
              where: { id: delivery.id },
              data: { statusCode: res.status, success: res.ok, deliveredAt: new Date(), response: (await res.text()).slice(0, 2000) },
            });
          } catch (err) {
            await this.prisma.webhookDelivery.update({
              where: { id: delivery.id },
              data: { success: false, response: (err as Error).message.slice(0, 2000) },
            });
          }
        }),
    );
  }
}
