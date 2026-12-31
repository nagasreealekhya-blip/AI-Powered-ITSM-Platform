import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { AuthUser } from '../common/auth-user';

export interface AuditInput {
  action: string;
  resourceType: string;
  resourceId?: string | null;
  description?: string;
  metadata?: unknown;
  user?: AuthUser | null;
  userId?: string | null;
  tenantId?: string | null;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

/** Best-effort audit writer. Audit failures must never break the request. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(input: AuditInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId: input.tenantId ?? input.user?.tenantId ?? 'tenant-default',
          userId: input.userId ?? input.user?.id ?? null,
          action: input.action,
          resourceType: input.resourceType,
          resourceId: input.resourceId ?? null,
          description: input.description ?? null,
          metadata: input.metadata ? JSON.stringify(input.metadata) : null,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
          requestId: input.requestId ?? null,
        },
      });
    } catch (err) {
      this.logger.warn(`Failed to write audit log: ${(err as Error).message}`);
    }
  }
}
