import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { STAFF_ROLES } from '@resolveiq/shared';
import { PrismaService } from '../database/prisma.service';
import type { AuthUser } from '../common/auth-user';

type IncidentLike = { id: string; requesterId: string; assigneeId: string | null };

/**
 * Single source of truth for incident visibility. The REST incident service
 * and the AI side-channels both go through this so the AI endpoints can never
 * bypass the row-level scoping enforced on /incidents.
 */
@Injectable()
export class IncidentAccessService {
  constructor(private readonly prisma: PrismaService) {}

  isStaff(user?: AuthUser | null): boolean {
    return Boolean(user && STAFF_ROLES.includes(user.role as (typeof STAFF_ROLES)[number]));
  }

  /**
   * Prisma `where` restricting incident rows to those the caller may see.
   * The schema uses scalar foreign keys without Prisma relations, so watched
   * incident ids are resolved with a separate query (same approach as the
   * incident list service).
   */
  async scopeWhere(user: AuthUser): Promise<Record<string, unknown>> {
    const tenantId = user.tenantId ?? 'tenant-default';
    if (this.isStaff(user)) {
      return { deletedAt: null, tenantId };
    }
    const watched = await this.prisma.incidentWatcher.findMany({
      where: { userId: user.id },
      select: { incidentId: true },
    });
    return {
      deletedAt: null,
      tenantId,
      OR: [
        { requesterId: user.id },
        { assigneeId: user.id },
        { id: { in: watched.map((w) => w.incidentId) } },
      ],
    };
  }

  /** Enforce view access on an already-loaded incident. */
  async assertView(incident: IncidentLike, user: AuthUser): Promise<void> {
    if (this.isStaff(user)) return;
    if (incident.requesterId === user.id || incident.assigneeId === user.id) return;
    const watcher = await this.prisma.incidentWatcher
      .findUnique({
        where: { incidentId_userId: { incidentId: incident.id, userId: user.id } },
      })
      .catch(() => null);
    if (watcher) return;
    throw new ForbiddenException('You do not have access to this incident');
  }

  /** Load a non-deleted incident and enforce view access. */
  async loadViewable(id: string, user: AuthUser) {
    const incident = await this.prisma.incident.findFirst({ where: { id, deletedAt: null } });
    if (!incident) throw new NotFoundException('Incident not found');
    await this.assertView(incident, user);
    return incident;
  }
}
