import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { IncidentsService } from './incidents.service';
import { IncidentAccessService } from './incident-access.service';
import type { AuthUser } from '../common/auth-user';

const admin = { id: 'u-admin', role: 'ADMIN', tenantId: 'tenant-default' } as AuthUser;
const sam = { id: 'u-sam', role: 'END_USER', tenantId: 'tenant-default' } as AuthUser;

const RESPOND_DUE = new Date('2027-01-01T10:00:00Z');
const RESOLVE_DUE = new Date('2027-01-01T18:00:00Z');

function makeService() {
  // `current` mirrors the "database row" so detail() reflects updates.
  const current: any = {
    id: 'inc-1', number: 'INC-2027-000001', title: 'VPN down', description: 'Gateway timeouts',
    status: 'NEW', priority: 'P1', impact: 'HIGH', urgency: 'HIGH', category: 'Network',
    requesterId: 'u-sam', assigneeId: null, tenantId: 'tenant-default', tags: '["vpn"]',
    createdAt: new Date(), updatedAt: new Date(), deletedAt: null, dueAt: RESOLVE_DUE,
    responseDueAt: RESPOND_DUE, firstRespondedAt: null, slaBreached: false,
  };
  const prisma: any = {
    incident: {
      create: jest.fn(async ({ data }: any) => { Object.assign(current, data, { id: 'inc-new' }); return { ...current }; }),
      findFirst: jest.fn(async () => ({ ...current })),
      findMany: jest.fn(async () => []),
      count: jest.fn(async () => 0),
      update: jest.fn(async ({ data }: any) => { Object.assign(current, data); return { ...current }; }),
      groupBy: jest.fn(async () => []),
    },
    incidentHistory: { create: jest.fn(async () => ({})), createMany: jest.fn(async () => ({})), findMany: jest.fn(async () => []) },
    incidentComment: { findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => ({ id: 'c1', ...data })), groupBy: jest.fn(async () => []) },
    incidentAttachment: { findMany: jest.fn(async () => []), groupBy: jest.fn(async () => []) },
    incidentRelation: { findMany: jest.fn(async () => []) },
    incidentWatcher: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null), upsert: jest.fn(), deleteMany: jest.fn() },
    user: { findMany: jest.fn(async () => []) },
  };
  const sla = { computeDueDates: jest.fn(async () => ({ responseDueAt: RESPOND_DUE, dueAt: RESOLVE_DUE, policyId: null })) };
  const notifications = { create: jest.fn().mockResolvedValue({}) };
  const outbox = { record: jest.fn().mockResolvedValue({}) };
  const audit = { log: jest.fn().mockResolvedValue({}) };
  const workflow = { run: jest.fn().mockResolvedValue(undefined) };
  const access = new IncidentAccessService(prisma);
  const service = new IncidentsService(prisma, sla as any, notifications as any, outbox as any, audit as any, access, workflow as any);
  return { service, prisma, sla, notifications, outbox, audit, workflow, current };
}

describe('IncidentsService.create', () => {
  it('creates an incident with priority, SLA dates, history, outbox and workflow hook', async () => {
    const { service, prisma, outbox, workflow } = makeService();
    const created = await service.create(
      { title: 'VPN down for branch', description: 'Gateway timeouts', category: 'Network', impact: 'HIGH', urgency: 'HIGH' } as any,
      admin,
    );

    expect(created.number).toMatch(/^INC-\d{4}-\d{6}$/);
    expect(created.status).toBe('NEW');
    const data = prisma.incident.create.mock.calls[0][0].data;
    expect(data.priority).toBe('P1');
    expect(data.responseDueAt).toEqual(RESPOND_DUE);
    expect(data.dueAt).toEqual(RESOLVE_DUE);
    expect(prisma.incidentHistory.create).toHaveBeenCalled();
    expect(outbox.record).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'incident.created', aggregateType: 'incident' }),
    );
    expect(workflow.run).toHaveBeenCalledWith('INCIDENT', 'CREATE', expect.objectContaining({ category: 'Network' }), admin);
  });

  it('defaults impact/urgency to MEDIUM when not supplied', async () => {
    const { service, prisma } = makeService();
    await service.create({ title: 'Printer jam again' } as any, admin);
    const data = prisma.incident.create.mock.calls[0][0].data;
    expect(data.impact).toBe('MEDIUM');
    expect(data.urgency).toBe('MEDIUM');
    expect(data.priority).toBe('P2'); // MEDIUM x MEDIUM
  });
});

describe('IncidentsService.list', () => {
  it('scopes end users to requester/assignee/watched incidents', async () => {
    const { service, prisma } = makeService();
    prisma.incidentWatcher.findMany.mockResolvedValueOnce([{ incidentId: 'inc-9' }]);
    prisma.incident.findMany.mockResolvedValueOnce([]);
    prisma.incident.count.mockResolvedValueOnce(0);

    await service.list({} as any, sam);

    const where = prisma.incident.findMany.mock.calls[0][0].where;
    expect(where.OR).toEqual([
      { requesterId: 'u-sam' },
      { assigneeId: 'u-sam' },
      { id: { in: ['inc-9'] } },
    ]);
  });

  it('applies status filters and search for staff', async () => {
    const { service, prisma } = makeService();
    prisma.incident.findMany.mockResolvedValueOnce([]);
    prisma.incident.count.mockResolvedValueOnce(0);

    await service.list({ status: 'NEW,TRIAGED', q: 'vpn' } as any, admin);

    const where = prisma.incident.findMany.mock.calls[0][0].where;
    expect(where.status).toEqual({ in: ['NEW', 'TRIAGED'] });
    expect(where.AND[0].OR).toEqual([
      { title: { contains: 'vpn' } },
      { description: { contains: 'vpn' } },
      { number: { contains: 'vpn' } },
    ]);
  });
});

describe('IncidentsService.transition', () => {
  it('moves NEW to IN_PROGRESS and stamps first response', async () => {
    const { service, prisma, workflow } = makeService();
    const updated = await service.transition('inc-1', { status: 'IN_PROGRESS' } as any, admin);

    expect(updated.status).toBe('IN_PROGRESS');
    const data = prisma.incident.update.mock.calls[0][0].data;
    expect(data.status).toBe('IN_PROGRESS');
    expect(data.firstRespondedAt).toBeInstanceOf(Date);
    expect(prisma.incidentHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ field: 'status', oldValue: 'NEW', newValue: 'IN_PROGRESS' }) }),
    );
    expect(workflow.run).toHaveBeenCalledWith('INCIDENT', 'TRANSITION', expect.objectContaining({ status: 'IN_PROGRESS' }), admin);
  });

  it('rejects an illegal jump (RESOLVED to IN_PROGRESS) with 400', async () => {
    const { service, prisma } = makeService();
    prisma.incident.findFirst.mockResolvedValueOnce({ ...makeService().current, status: 'RESOLVED' });
    await expect(service.transition('inc-1', { status: 'IN_PROGRESS' } as any, admin)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.incident.update).not.toHaveBeenCalled();
  });

  it('forbids end users from changing status', async () => {
    const { service } = makeService();
    await expect(service.transition('inc-1', { status: 'IN_PROGRESS' } as any, sam)).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('IncidentsService.update', () => {
  it('lets staff edit priority and logs the change', async () => {
    const { service, prisma } = makeService();
    await service.update('inc-1', { priority: 'P2' } as any, admin);
    const data = prisma.incident.update.mock.calls[0][0].data;
    expect(data.priority).toBe('P2');
    expect(prisma.incidentHistory.createMany).toHaveBeenCalled();
  });

  it('restricts end users to title/description/category only', async () => {
    const { service, prisma } = makeService();
    await service.update('inc-1', { priority: 'P4', category: 'Access' } as any, sam);
    const data = prisma.incident.update.mock.calls[0][0].data;
    expect(data).toEqual({ category: 'Access' });
  });
});

describe('IncidentsService.addComment', () => {
  it('allows staff internal notes and stamps first response', async () => {
    const { service, prisma } = makeService();
    await service.addComment('inc-1', { body: 'investigating', visibility: 'INTERNAL' } as any, admin);
    expect(prisma.incidentComment.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ visibility: 'INTERNAL' }) }),
    );
    expect(prisma.incident.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ firstRespondedAt: expect.any(Date) }) }),
    );
  });

  it('rejects internal notes from end users', async () => {
    const { service } = makeService();
    await expect(service.addComment('inc-1', { body: 'hi', visibility: 'INTERNAL' } as any, sam)).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('IncidentsService.remove', () => {
  it('soft-deletes for staff and forbids end users', async () => {
    const { service, prisma } = makeService();
    await service.remove('inc-1', admin);
    expect(prisma.incident.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ deletedAt: expect.any(Date) }) }),
    );
    await expect(service.remove('inc-1', sam)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
