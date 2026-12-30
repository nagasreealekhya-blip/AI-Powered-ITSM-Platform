import { getRoleNames, hasAnyRole, hasPermission, hasRole } from '../../common/utils/user-context';

describe('user-context helpers', () => {
  it('reads normalized string roles', () => {
    const user = { roles: ['admin', 'technician'], permissions: ['tickets:read'] };
    expect(getRoleNames(user)).toEqual(['admin', 'technician']);
    expect(hasRole(user, 'admin')).toBe(true);
    expect(hasRole(user, 'viewer')).toBe(false);
    expect(hasAnyRole(user, ['manager', 'technician'])).toBe(true);
    expect(hasPermission(user, 'tickets', 'read')).toBe(true);
    expect(hasPermission(user, 'tickets', 'delete')).toBe(false);
  });

  it('supports legacy role objects with embedded permissions', () => {
    const user = {
      roles: [
        {
          name: 'manager',
          permissions: [{ permission: { resource: 'changes', action: 'approve' } }],
        },
      ],
    };
    expect(getRoleNames(user)).toEqual(['manager']);
    expect(hasRole(user, 'manager')).toBe(true);
    expect(hasPermission(user, 'changes', 'approve')).toBe(true);
    expect(hasPermission(user, 'changes', 'delete')).toBe(false);
  });

  it('fails closed for missing users and missing fields', () => {
    expect(getRoleNames(undefined)).toEqual([]);
    expect(hasRole(null, 'admin')).toBe(false);
    expect(hasAnyRole(undefined, ['admin'])).toBe(false);
    expect(hasPermission(undefined, 'tickets', 'read')).toBe(false);
    expect(hasPermission({ roles: [] }, 'tickets', 'read')).toBe(false);
  });
});
