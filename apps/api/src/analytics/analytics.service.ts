import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { RESOURCE_REGISTRY } from '../resources/resource.registry';
import { IncidentAccessService } from '../incidents/incident-access.service';
import type { AuthUser } from '../common/auth-user';

/** Neutralize CSV formula injection (= + - @, tab/CR prefixes). */
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let s = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: IncidentAccessService,
  ) {}

  async dashboard(user: AuthUser) {
    const now = new Date();
    const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
    const openStatuses = ['NEW', 'TRIAGED', 'IN_PROGRESS', 'PENDING', 'REOPENED'];

    // Row-level scope: staff see the whole tenant; end users only their own,
    // assigned or watched incidents — across every widget, not just the list.
    const scope = await this.access.scopeWhere(user);

    const [
      total, open, inProgress, resolved, closed, breached, createdToday, resolvedToday,
      statusGroups, priorityGroups, categoryGroups, assigneeGroups, recent, dueSoon,
      withFirstResponse, resolvedRows,
    ] = await Promise.all([
      this.prisma.incident.count({ where: scope }),
      this.prisma.incident.count({ where: { ...scope, status: { in: openStatuses } } }),
      this.prisma.incident.count({ where: { ...scope, status: 'IN_PROGRESS' } }),
      this.prisma.incident.count({ where: { ...scope, status: 'RESOLVED' } }),
      this.prisma.incident.count({ where: { ...scope, status: 'CLOSED' } }),
      this.prisma.incident.count({ where: { ...scope, slaBreached: true } }),
      this.prisma.incident.count({ where: { ...scope, createdAt: { gte: todayStart } } }),
      this.prisma.incident.count({ where: { ...scope, resolvedAt: { gte: todayStart } } }),
      this.prisma.incident.groupBy({ by: ['status'], where: scope, _count: { _all: true } }),
      this.prisma.incident.groupBy({ by: ['priority'], where: scope, _count: { _all: true } }),
      this.prisma.incident.groupBy({ by: ['category'], where: scope, _count: { _all: true }, orderBy: { _count: { category: 'desc' } }, take: 8 }),
      this.prisma.incident.groupBy({ by: ['assigneeId'], where: scope, _count: { _all: true } }),
      this.prisma.incident.findMany({ where: scope, orderBy: { createdAt: 'desc' }, take: 8 }),
      this.prisma.incident.count({ where: { ...scope, status: { in: openStatuses }, dueAt: { lte: new Date(Date.now() + 24 * 3600_000) } } }),
      this.prisma.incident.findMany({ where: { ...scope, firstRespondedAt: { not: null } }, select: { createdAt: true, firstRespondedAt: true }, take: 500 }),
      this.prisma.incident.findMany({ where: { ...scope, resolvedAt: { not: null } }, select: { createdAt: true, resolvedAt: true }, take: 500 }),
    ]);

    const avgFirstResponseMinutes = withFirstResponse.length
      ? Math.round(
          (withFirstResponse.reduce((s, i) => s + (new Date(i.firstRespondedAt!).getTime() - new Date(i.createdAt).getTime()), 0) /
            withFirstResponse.length / 60000) * 10,
        ) / 10
      : 0;
    const avgResolutionHours = resolvedRows.length
      ? Math.round(
          (resolvedRows.reduce((s, i) => s + (new Date(i.resolvedAt!).getTime() - new Date(i.createdAt).getTime()), 0) /
            resolvedRows.length / 3600000) * 10,
        ) / 10
      : 0;

    // 14-day trend
    const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - 13);
    const all = await this.prisma.incident.findMany({
      where: { ...scope, createdAt: { gte: since } },
      select: { createdAt: true, resolvedAt: true },
    });
    const trend: { date: string; created: number; resolved: number }[] = [];
    for (let d = 13; d >= 0; d--) {
      const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - d);
      const next = new Date(day); next.setDate(day.getDate() + 1);
      trend.push({
        date: day.toISOString().slice(5, 10),
        created: all.filter((i) => new Date(i.createdAt) >= day && new Date(i.createdAt) < next).length,
        resolved: all.filter((i) => i.resolvedAt && new Date(i.resolvedAt) >= day && new Date(i.resolvedAt) < next).length,
      });
    }

    // Agent workload
    const assigneeIds = assigneeGroups.map((g) => g.assigneeId).filter(Boolean) as string[];
    const users = await this.prisma.user.findMany({
      where: { id: { in: assigneeIds } },
      select: { id: true, firstName: true, lastName: true, email: true, role: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));
    const agentWorkload = assigneeGroups
      .filter((g) => g.assigneeId)
      .map((g) => ({
        user: userMap.get(g.assigneeId!) ?? { id: g.assigneeId },
        total: g._count._all,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);

    return {
      kpis: {
        total, open, inProgress, resolved, closed, breached, createdToday, resolvedToday, dueSoon,
        avgFirstResponseMinutes, avgResolutionHours,
        slaCompliance: total ? Math.round(((total - breached) / total) * 1000) / 10 : 100,
      },
      statusDistribution: statusGroups.map((g) => ({ name: g.status, value: g._count._all })),
      priorityDistribution: priorityGroups.map((g) => ({ name: g.priority, value: g._count._all })),
      categoryDistribution: categoryGroups.map((g) => ({ name: g.category ?? 'Uncategorized', value: g._count._all })),
      trend,
      agentWorkload,
      recentIncidents: recent,
    };
  }

  async agentPerformance() {
    const incidents = await this.prisma.incident.findMany({
      where: { assigneeId: { not: null } },
      select: { assigneeId: true, status: true, slaBreached: true, createdAt: true, resolvedAt: true, firstRespondedAt: true },
      take: 5000,
    });
    const map = new Map<string, any>();
    for (const i of incidents) {
      const row = map.get(i.assigneeId!) ?? { assigneeId: i.assigneeId, assigned: 0, resolved: 0, breached: 0, resolutionMinutes: 0, responseMinutes: 0, responseCount: 0 };
      row.assigned++;
      if (['RESOLVED', 'CLOSED'].includes(i.status)) row.resolved++;
      if (i.slaBreached) row.breached++;
      if (i.resolvedAt) row.resolutionMinutes += (new Date(i.resolvedAt).getTime() - new Date(i.createdAt).getTime()) / 60000;
      if (i.firstRespondedAt) {
        row.responseMinutes += (new Date(i.firstRespondedAt).getTime() - new Date(i.createdAt).getTime()) / 60000;
        row.responseCount++;
      }
      map.set(i.assigneeId!, row);
    }
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...map.keys()] } },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));
    return [...map.values()].map((r) => ({
      user: userMap.get(r.assigneeId) ?? { id: r.assigneeId },
      assigned: r.assigned,
      resolved: r.resolved,
      breached: r.breached,
      avgResolutionHours: r.resolved ? Math.round((r.resolutionMinutes / r.resolved / 60) * 10) / 10 : 0,
      avgFirstResponseMinutes: r.responseCount ? Math.round((r.responseMinutes / r.responseCount) * 10) / 10 : 0,
    }));
  }

  async exportCsv(resource: string): Promise<{ filename: string; csv: string }> {
    if (resource === 'incidents') {
      const rows = await this.prisma.incident.findMany({ orderBy: { createdAt: 'desc' }, take: 5000 });
      const userIds = [...new Set(rows.flatMap((r) => [r.requesterId, r.assigneeId].filter(Boolean)))] as string[];
      const users = await this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, email: true, firstName: true, lastName: true } });
      const um = new Map(users.map((u) => [u.id, `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email]));
      const header = ['Number', 'Title', 'Status', 'Priority', 'Category', 'Requester', 'Assignee', 'Created', 'Resolved'];
      const lines = rows.map((r) => [
        r.number, r.title, r.status, r.priority, r.category,
        um.get(r.requesterId) ?? r.requesterId, r.assigneeId ? um.get(r.assigneeId) ?? r.assigneeId : '',
        r.createdAt.toISOString(), r.resolvedAt?.toISOString() ?? '',
      ].map(csvCell).join(','));
      return { filename: `incidents-${Date.now()}.csv`, csv: [header.join(','), ...lines].join('\n') };
    }

    const config = RESOURCE_REGISTRY[resource];
    if (!config) throw new NotFoundException(`Unknown export resource: ${resource}`);
    const delegate = (this.prisma as any)[config.model];
    const rows = await delegate.findMany({ take: 5000, orderBy: { createdAt: 'desc' } });
    const columns = rows.length ? Object.keys(rows[0]) : ['id'];
    const lines = rows.map((r: any) => columns.map((c) => csvCell(r[c])).join(','));
    return { filename: `${resource}-${Date.now()}.csv`, csv: [columns.join(','), ...lines].join('\n') };
  }

  /** Execute a saved report definition and record an execution row. */
  async runReport(id: string, user?: AuthUser): Promise<{ executionId: string; filename: string; csv: string; rowCount: number }> {
    const def = await this.prisma.reportDefinition.findUnique({ where: { id } });
    if (!def) throw new NotFoundException('Report definition not found');

    const resource = !def.entity || def.entity === 'incident' ? 'incidents' : def.entity;
    const { csv } = await this.exportCsv(resource);
    const rowCount = Math.max(0, csv.split('\n').length - 1);
    const safeName = def.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'report';
    const filename = `${safeName}-${Date.now()}.csv`;

    const execution = await this.prisma.reportExecution.create({
      data: {
        reportId: def.id,
        status: 'SUCCESS',
        format: def.format || 'CSV',
        rowCount,
        createdById: user?.id ?? null,
      },
    });
    await this.prisma.reportDefinition
      .update({ where: { id: def.id }, data: { lastRunAt: new Date() } })
      .catch(() => undefined);

    return { executionId: execution.id, filename, csv, rowCount };
  }
}
