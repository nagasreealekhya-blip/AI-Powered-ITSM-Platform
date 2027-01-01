import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { IncidentAccessService } from './incident-access.service';
import type { AuthUser } from '../common/auth-user';

const admin = { id: 'u-admin', role: 'ADMIN', tenantId: 't1' } as AuthUser;
const sam = { id: 'u-sam', role: 'END_USER', tenantId: 't1' } as AuthUser;

function makeService(watcher: any = null, watchedIds: string[] = []) {
  const prisma: any = {
    incident: { findFirst: jest.fn() },
    incidentWatcher: {
      findUnique: jest.fn(async () => watcher),
      findMany: jest.fn(async () => watchedIds.map((id) => ({ incidentId: id }))),
    },
  };
  return { service: new IncidentAccessService(prisma), prisma };
}

const incident = { id: 'inc-1', requesterId: 'u-sam', assigneeId: 'u-agent' };

describe('IncidentAccessService', () => {
  it('treats staff as global viewers without watcher lookup', async () => {
    const { service, prisma } = makeService();
    await expect(service.assertView(incident, admin)).resolves.toBeUndefined();
    expect(prisma.incidentWatcher.findUnique).not.toHaveBeenCalled();
    const where = await service.scopeWhere(admin);
    expect(where).toMatchObject({ deletedAt: null, tenantId: 't1' });
    expect((where as any).OR).toBeUndefined();
  });

  it('allows the requester and assignee', async () => {
    const { service } = makeService();
    await expect(service.assertView(incident, sam)).resolves.toBeUndefined();
    await expect(service.assertView({ ...incident, requesterId: 'other', assigneeId: 'u-sam' }, sam)).resolves.toBeUndefined();
  });

  it('allows a watcher and denies unrelated users', async () => {
    const watched = makeService({ id: 'w1' });
    await expect(watched.service.assertView({ ...incident, requesterId: 'x', assigneeId: 'y' }, sam)).resolves.toBeUndefined();

    const denied = makeService(null);
    await expect(denied.service.assertView({ ...incident, requesterId: 'x', assigneeId: 'y' }, sam)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('builds an end-user scope with requester, assignee and watched ids', async () => {
    const { service } = makeService(null, ['inc-9']);
    const where: any = await service.scopeWhere(sam);
    expect(where.tenantId).toBe('t1');
    expect(where.OR).toHaveLength(3);
    expect(where.OR[2]).toEqual({ id: { in: ['inc-9'] } });
  });

  it('loadViewable throws NotFound for a missing incident', async () => {
    const { service, prisma } = makeService();
    prisma.incident.findFirst.mockResolvedValue(null);
    await expect(service.loadViewable('missing', admin)).rejects.toBeInstanceOf(NotFoundException);
  });
});
