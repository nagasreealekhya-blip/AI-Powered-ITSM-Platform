import { AnalyticsService } from './analytics.service';
import { IncidentAccessService } from '../incidents/incident-access.service';
import type { AuthUser } from '../common/auth-user';

const admin = { id: 'u-admin', role: 'ADMIN', tenantId: 't1' } as AuthUser;

function makeService(overrides: any = {}) {
  const scope = { deletedAt: null, tenantId: 't1' };
  const access = { scopeWhere: jest.fn(async () => scope) } as any;
  const prisma: any = {
    incident: {
      count: jest.fn(async () => 0),
      groupBy: jest.fn(async () => []),
      findMany: jest.fn(async () => []),
    },
    user: { findMany: jest.fn(async () => []) },
    reportDefinition: { findUnique: jest.fn(), update: jest.fn().mockResolvedValue({}) },
    reportExecution: { create: jest.fn(async ({ data }: any) => ({ id: 'exec-1', ...data })) },
    ...overrides,
  };
  const service = new AnalyticsService(prisma, access);
  return { service, prisma, access, scope };
}

describe('AnalyticsService.dashboard', () => {
  it('applies the caller row-scope to counts, groupings and recents', async () => {
    const { service, prisma } = makeService();
    prisma.incident.findMany
      .mockResolvedValueOnce([{ id: 'inc-1', requesterId: 'u-sam', createdAt: new Date(), resolvedAt: null, title: 'T', number: 'INC-1', status: 'NEW', priority: 'P3' }]) // recent
      .mockResolvedValueOnce([]) // firstResponse rows
      .mockResolvedValueOnce([]) // resolved rows
      .mockResolvedValueOnce([]); // trend rows

    const dash = await service.dashboard(admin);

    expect(dash.kpis.total).toBe(0);
    // Every query must carry the scoped where (not just the list endpoints).
    for (const call of prisma.incident.count.mock.calls) {
      expect(call[0].where).toEqual(expect.objectContaining({ tenantId: 't1' }));
    }
    for (const call of prisma.incident.groupBy.mock.calls) {
      expect(call[0].where).toEqual(expect.objectContaining({ tenantId: 't1' }));
    }
    const recentWhere = prisma.incident.findMany.mock.calls[0][0].where;
    expect(recentWhere).toEqual(expect.objectContaining({ tenantId: 't1' }));
  });
});

describe('AnalyticsService.exportCsv', () => {
  it('neutralizes CSV formula injection in user-controlled cells', async () => {
    const { service, prisma } = makeService();
    prisma.incident.findMany.mockResolvedValueOnce([
      { number: 'INC-1', title: '=HYPERLINK("http://evil")', status: 'NEW', priority: 'P3', category: 'X', requesterId: 'u1', assigneeId: null, createdAt: new Date(), resolvedAt: null },
    ]);

    const { csv } = await service.exportCsv('incidents');

    expect(csv).toContain("'=HYPERLINK");
    expect(csv.split('\n')[0]).toBe('Number,Title,Status,Priority,Category,Requester,Assignee,Created,Resolved');
  });

  it('rejects unknown export resources', async () => {
    const { service } = makeService();
    await expect(service.exportCsv('nope')).rejects.toThrow('Unknown export resource');
  });
});

describe('AnalyticsService.runReport', () => {
  it('executes a saved definition, records an execution and returns CSV', async () => {
    const { service, prisma } = makeService();
    prisma.reportDefinition.findUnique.mockResolvedValueOnce({
      id: 'rep-1', name: 'Weekly Incidents', type: 'INCIDENT_SUMMARY', entity: 'incident', format: 'CSV',
    });
    prisma.incident.findMany.mockResolvedValueOnce([
      { number: 'INC-1', title: 'T', status: 'NEW', priority: 'P3', category: 'X', requesterId: 'u1', assigneeId: null, createdAt: new Date(), resolvedAt: null },
    ]);

    const result = await service.runReport('rep-1', admin);

    expect(result.executionId).toBe('exec-1');
    expect(result.filename).toMatch(/^weekly-incidents-\d+\.csv$/);
    expect(result.csv).toContain('INC-1');
    expect(prisma.reportExecution.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ reportId: 'rep-1', status: 'SUCCESS' }) }),
    );
    expect(prisma.reportDefinition.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { lastRunAt: expect.any(Date) } }),
    );
  });

  it('throws for a missing report definition', async () => {
    const { service, prisma } = makeService();
    prisma.reportDefinition.findUnique.mockResolvedValueOnce(null);
    await expect(service.runReport('missing', admin)).rejects.toThrow('Report definition not found');
  });
});
