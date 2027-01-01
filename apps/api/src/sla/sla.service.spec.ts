import { SlaService } from './sla.service';

const HOUR = 3600_000;

function makeService() {
  const prisma: any = {
    slaPolicy: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null) },
    businessCalendar: { findUnique: jest.fn(async () => null) },
    incident: {
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
      update: jest.fn(async ({ data }: any) => data),
    },
    slaBreach: { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => ({ id: 'b1', ...data })) },
    escalationRule: { findMany: jest.fn(async () => []) },
    escalation: { findFirst: jest.fn(async () => null), create: jest.fn(async ({ data }: any) => ({ id: 'e1', ...data })) },
    teamMember: { findMany: jest.fn(async () => []) },
  };
  const notifications = { create: jest.fn().mockResolvedValue({}) };
  const outbox = { record: jest.fn().mockResolvedValue({}) };
  const service = new SlaService(prisma, notifications as any, outbox as any);
  return { service, prisma, notifications, outbox };
}

describe('SlaService.computeDueDates', () => {
  it('falls back to priority defaults when no policy matches', async () => {
    const { service } = makeService();
    const now = new Date();
    const { responseDueAt, dueAt, policyId } = await service.computeDueDates('P3', 'Network', now);

    expect(policyId).toBeNull();
    const responseMinutes = (responseDueAt.getTime() - now.getTime()) / 60000;
    const resolutionMinutes = (dueAt.getTime() - now.getTime()) / 60000;
    expect(Math.round(responseMinutes)).toBe(240);   // PRIORITY_SLA_MINUTES.P3.response
    expect(Math.round(resolutionMinutes)).toBe(1440); // PRIORITY_SLA_MINUTES.P3.resolution
  });

  it('uses a matching policy and business-hours calendar when configured', async () => {
    const svc = makeService();
    svc.prisma.slaPolicy.findMany.mockResolvedValue([
      { id: 'p1', priority: 'P1', category: null, responseMinutes: 15, resolutionMinutes: 120, businessHoursOnly: true, calendarId: 'cal-1', isActive: true },
    ]);
    svc.prisma.businessCalendar.findUnique.mockResolvedValue({
      id: 'cal-1', workingDays: '[1,2,3,4,5]', startTime: '09:00', endTime: '17:00',
    });

    // Friday 16:30 LOCAL + 15 business minutes -> Friday 16:45 (inside the window).
    const fridayAfternoon = new Date(2027, 0, 1, 16, 30); // 2027-01-01 is a Friday
    const { responseDueAt, dueAt, policyId } = await svc.service.computeDueDates('P1', 'Network', fridayAfternoon);

    expect(policyId).toBe('p1');
    expect(responseDueAt.getDay()).toBe(5); // still Friday
    expect(responseDueAt.getHours()).toBe(16);
    expect(responseDueAt.getMinutes()).toBe(45);

    // Saturday start rolls to the next working window: Monday 09:00 + 15 min = 09:15.
    const saturday = new Date(2027, 0, 2, 10, 0);
    const weekend = await svc.service.computeDueDates('P1', 'Network', saturday);
    expect(weekend.responseDueAt.getDay()).toBe(1); // Monday
    expect(weekend.responseDueAt.getHours()).toBe(9);
    expect(weekend.responseDueAt.getMinutes()).toBe(15);
  });
});

describe('SlaService.scanBreaches', () => {
  it('records response breaches and notifies the assignee', async () => {
    const { service, prisma, notifications } = makeService();
    const overdue = {
      id: 'inc-1', number: 'INC-1', title: 'T', tenantId: 't1',
      firstRespondedAt: null, responseDueAt: new Date(Date.now() - 2 * HOUR),
      dueAt: new Date(Date.now() + 2 * HOUR), slaBreached: false, status: 'NEW', assigneeId: 'u-agent',
    };
    prisma.incident.findMany
      .mockResolvedValueOnce([overdue])  // awaiting response
      .mockResolvedValueOnce([])         // overdue resolution
      .mockResolvedValueOnce([]);        // escalation candidates

    const result = await service.scanBreaches();

    expect(result.response).toBe(1);
    expect(result.resolution).toBe(0);
    expect(prisma.slaBreach.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ incidentId: 'inc-1', breachType: 'RESPONSE' }) }),
    );
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u-agent', type: 'SLA_WARNING' }),
    );
    expect(prisma.incident.update).not.toHaveBeenCalled(); // slaBreached flag only set on resolution breach
  });

  it('marks resolution breaches on the incident and deduplicates', async () => {
    const { service, prisma } = makeService();
    const overdue = {
      id: 'inc-2', number: 'INC-2', title: 'T', tenantId: 't1',
      firstRespondedAt: new Date(), responseDueAt: new Date(Date.now() - 3 * HOUR),
      dueAt: new Date(Date.now() - 1 * HOUR), slaBreached: false, status: 'IN_PROGRESS', assigneeId: 'u-agent',
    };
    prisma.incident.findMany
      .mockResolvedValueOnce([])      // no response breaches
      .mockResolvedValueOnce([overdue]) // resolution breach
      .mockResolvedValueOnce([]);       // escalations

    const result = await service.scanBreaches();

    expect(result.resolution).toBe(1);
    expect(prisma.incident.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { slaBreached: true } }),
    );
    // A second scan must not duplicate the breach row.
    expect(prisma.slaBreach.create).toHaveBeenCalledTimes(1);
  });
});

describe('SlaService escalations', () => {
  it('creates an escalation once and notifies the target user', async () => {
    const { service, prisma, notifications } = makeService();
    const stale = {
      id: 'inc-3', number: 'INC-3', title: 'T', tenantId: 't1', status: 'NEW',
      createdAt: new Date(Date.now() - 3 * HOUR), priority: 'P1', assigneeId: 'u-agent',
    };
    prisma.escalationRule.findMany.mockResolvedValueOnce([
      { id: 'esc-1', name: 'P1 escalation', slaPolicyId: null, triggerAfterMinutes: 30, level: 'L1', notifyUserId: 'u-manager', notifyTeamId: null, action: 'NOTIFY', isActive: true },
    ]);
    prisma.incident.findMany
      .mockResolvedValueOnce([])      // response breaches
      .mockResolvedValueOnce([])      // resolution breaches
      .mockResolvedValueOnce([stale]); // escalation candidates
    prisma.escalation.findFirst.mockResolvedValueOnce(null);

    const result = await service.scanBreaches();

    expect(result.escalations).toBe(1);
    expect(prisma.escalation.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ incidentId: 'inc-3', level: 'L1' }) }),
    );
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u-manager', type: 'ESCALATION' }),
    );
  });

  it('does not duplicate an existing escalation for the same incident + level', async () => {
    const { service, prisma, notifications } = makeService();
    prisma.escalationRule.findMany.mockResolvedValueOnce([
      { id: 'esc-1', name: 'P1 escalation', slaPolicyId: null, triggerAfterMinutes: 30, level: 'L1', notifyUserId: 'u-manager', notifyTeamId: null, action: 'NOTIFY', isActive: true },
    ]);
    prisma.incident.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'inc-3', number: 'INC-3', title: 'T', tenantId: 't1', status: 'NEW', createdAt: new Date(Date.now() - 3 * HOUR), priority: 'P1' }]);
    prisma.escalation.findFirst.mockResolvedValueOnce({ id: 'exists' });

    const result = await service.scanBreaches();

    expect(result.escalations).toBe(0);
    expect(prisma.escalation.create).not.toHaveBeenCalled();
    expect(notifications.create).not.toHaveBeenCalled();
  });
});
