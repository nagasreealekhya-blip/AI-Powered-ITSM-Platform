import {
  computePriority,
  INCIDENT_TRANSITIONS,
  Permissions,
  roleHasPermission,
} from '@resolveiq/shared';

describe('Shared ITSM domain rules', () => {
  it('computes the impact × urgency priority matrix', () => {
    expect(computePriority('HIGH', 'HIGH')).toBe('P1');
    expect(computePriority('HIGH', 'LOW')).toBe('P2');
    expect(computePriority('MEDIUM', 'MEDIUM')).toBe('P2');
    expect(computePriority('LOW', 'LOW')).toBe('P4');
  });

  it('defines a valid incident state graph', () => {
    expect(INCIDENT_TRANSITIONS.NEW).toContain('IN_PROGRESS');
    expect(INCIDENT_TRANSITIONS.RESOLVED).toContain('CLOSED');
    expect(INCIDENT_TRANSITIONS.RESOLVED).toContain('REOPENED');
    // A closed ticket cannot jump straight back to in-progress.
    expect(INCIDENT_TRANSITIONS.CLOSED).not.toContain('IN_PROGRESS');
  });

  it('enforces RBAC permission boundaries', () => {
    expect(roleHasPermission('ADMIN', Permissions.USER_MANAGE)).toBe(true);
    expect(roleHasPermission('AGENT', Permissions.INCIDENT_RESOLVE)).toBe(true);
    expect(roleHasPermission('END_USER', Permissions.AUDIT_READ)).toBe(false);
    expect(roleHasPermission('END_USER', Permissions.INCIDENT_CREATE)).toBe(true);
    expect(roleHasPermission(undefined, Permissions.INCIDENT_READ)).toBe(false);
  });
});
