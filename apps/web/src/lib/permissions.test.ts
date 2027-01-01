import { describe, expect, it } from 'vitest';
import { canAccess, filterNavGroups, ADMIN_PERMISSIONS } from './permissions';

const allow = () => true;
const deny = () => false;
const only = (allowed: string[]) => (p: string) => allowed.includes(p);

describe('permission navigation filtering', () => {
  it('shows items without a required permission to everyone', () => {
    expect(canAccess({}, deny as any)).toBe(true);
    expect(canAccess({ perm: 'incident:read' as any }, allow as any)).toBe(true);
    expect(canAccess({ perm: 'audit:read' as any }, deny as any)).toBe(false);
  });

  it('supports anyPerm (OR) lists', () => {
    const has = only(['audit:read']) as any;
    expect(canAccess({ anyPerm: ['user:manage', 'audit:read'] as any }, has)).toBe(true);
    expect(canAccess({ anyPerm: ['user:manage', 'settings:manage'] as any }, has)).toBe(false);
  });

  it('drops hidden items and then empty groups', () => {
    const groups = [
      { label: 'Open', items: [{ to: '/a' }, { to: '/b', perm: 'audit:read' }] },
      { label: 'Closed', items: [{ to: '/c', perm: 'settings:manage' }] },
    ];
    const filtered = filterNavGroups(groups as any, only(['audit:read']) as any);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].items.map((i: any) => i.to)).toEqual(['/a', '/b']);
  });

  it('exposes a non-empty admin permission set', () => {
    expect(ADMIN_PERMISSIONS.length).toBeGreaterThan(5);
  });
});
