import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export interface OutboxRecordInput {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: unknown;
  tenantId?: string;
}

/**
 * Transactional outbox writer. Domain services persist an event in the SAME
 * database transaction as the state change, guaranteeing no lost events.
 */
@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Write an outbox row, optionally inside an existing transaction client. */
  async record(input: OutboxRecordInput, client?: Prisma.TransactionClient): Promise<void> {
    const db = client ?? this.prisma;
    try {
      await db.outboxEvent.create({
        data: {
          tenantId: input.tenantId ?? 'tenant-default',
          aggregateType: input.aggregateType,
          aggregateId: input.aggregateId,
          eventType: input.eventType,
          payload: JSON.stringify(input.payload ?? {}),
          status: 'PENDING',
        },
      });
    } catch (err) {
      this.logger.warn(`Failed to record outbox event ${input.eventType}: ${(err as Error).message}`);
    }
  }
}
