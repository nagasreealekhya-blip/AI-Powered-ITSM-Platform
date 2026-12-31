import { addBusinessMinutes, addMinutes } from './sla-time';

describe('SLA time math', () => {
  it('adds raw minutes without a calendar', () => {
    const start = new Date('2026-01-05T10:00:00.000Z');
    expect(addMinutes(start, 90).toISOString()).toBe('2026-01-05T11:30:00.000Z');
  });

  it('skips the weekend when adding business minutes', () => {
    // Friday 2026-01-02 16:00 local, 9–17 working window.
    // 60 min remain Friday; the next 60 fall on Monday 09:00–10:00.
    const friday = new Date(2026, 0, 2, 16, 0, 0);
    const result = addBusinessMinutes(friday, 120, {
      workingDays: [1, 2, 3, 4, 5],
      startTime: '09:00',
      endTime: '17:00',
    });
    expect(result.getDay()).toBe(1); // Monday
    expect(result.getHours()).toBe(10);
  });

  it('rolls a start before opening to the window start', () => {
    const mondayEarly = new Date(2026, 0, 5, 6, 0, 0);
    const result = addBusinessMinutes(mondayEarly, 30, {
      workingDays: [1, 2, 3, 4, 5],
      startTime: '09:00',
      endTime: '17:00',
    });
    expect(result.getHours()).toBe(9);
    expect(result.getMinutes()).toBe(30);
  });
});
