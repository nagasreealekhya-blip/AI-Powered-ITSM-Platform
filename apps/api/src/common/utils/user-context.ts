/**
 * Shared helpers for interpreting the authenticated user context.
 *
 * The JWT strategy exposes a normalized context:
 *   { id, email, tenantId, roles: string[], permissions: string[] }
 * Some legacy service tests still pass role objects ({ name, permissions: [...] })
 * so these helpers accept both shapes while production always uses the normalized one.
 */

type PermissionEntry = {
  permission?: { action?: string; resource?: string };
};

type RoleLike =
  | string
  | {
      name?: string;
      permissions?: PermissionEntry[];
    };

export interface UserContextLike {
  id?: string;
  email?: string;
  tenantId?: string;
  roles?: RoleLike[];
  permissions?: string[];
}

export function getRoleNames(user?: UserContextLike | null): string[] {
  if (!user?.roles) return [];
  return user.roles
    .map((role) => (typeof role === 'string' ? role : (role?.name ?? '')))
    .filter((name): name is string => Boolean(name));
}

export function hasRole(user: UserContextLike | null | undefined, roleName: string): boolean {
  return getRoleNames(user).includes(roleName);
}

export function hasAnyRole(user: UserContextLike | null | undefined, roleNames: string[]): boolean {
  const names = getRoleNames(user);
  return roleNames.some((role) => names.includes(role));
}

/**
 * Checks a `resource:action` permission (e.g. `tickets:read`).
 * Also supports legacy role objects that embed RolePermission rows.
 */
export function hasPermission(
  user: UserContextLike | null | undefined,
  resource: string,
  action: string
): boolean {
  if (!user) return false;
  const key = `${resource}:${action}`;
  if (Array.isArray(user.permissions) && user.permissions.includes(key)) {
    return true;
  }
  return (user.roles ?? []).some(
    (role) =>
      typeof role === 'object' &&
      role !== null &&
      (role.permissions ?? []).some(
        (rp) => rp?.permission?.action === action && rp?.permission?.resource === resource
      )
  );
}
