import { Permissions, type Permission } from '@resolveiq/shared';

export type HasPermission = (permission: Permission) => boolean;

/**
 * Mirrors the write permissions declared in the API resource registry so the
 * generic CRUD UI can hide actions the API would reject. Resources absent from
 * this map fall back to "any staff role" (matching the backend default).
 */
export const RESOURCE_WRITE_PERMISSIONS: Record<string, Permission> = {
  departments: Permissions.TEAM_MANAGE,
  teams: Permissions.TEAM_MANAGE,
  'team-members': Permissions.TEAM_MANAGE,
  calendars: Permissions.SLA_MANAGE,
  'service-categories': Permissions.CATALOG_MANAGE,
  services: Permissions.CATALOG_MANAGE,
  requests: Permissions.REQUEST_CREATE,
  problems: Permissions.PROBLEM_MANAGE,
  'known-errors': Permissions.PROBLEM_MANAGE,
  'problem-links': Permissions.PROBLEM_MANAGE,
  changes: Permissions.CHANGE_MANAGE,
  'change-tasks': Permissions.CHANGE_MANAGE,
  'kb-categories': Permissions.KB_MANAGE,
  articles: Permissions.KB_CREATE,
  assets: Permissions.CMDB_MANAGE,
  'configuration-items': Permissions.CMDB_MANAGE,
  relationships: Permissions.CMDB_MANAGE,
  'sla-policies': Permissions.SLA_MANAGE,
  'escalation-rules': Permissions.SLA_MANAGE,
  'notification-templates': Permissions.NOTIFICATION_MANAGE,
  webhooks: Permissions.WEBHOOK_MANAGE,
  'workflow-rules': Permissions.WORKFLOW_MANAGE,
  reports: Permissions.REPORTS_MANAGE,
  settings: Permissions.SETTINGS_MANAGE,
  'ai-prompts': Permissions.AI_MANAGE,
  'ai-suggestions': Permissions.AI_MANAGE,
};

export function canWriteResource(resourceKey: string, has: HasPermission, isStaff: boolean): boolean {
  const perm = RESOURCE_WRITE_PERMISSIONS[resourceKey];
  return perm ? has(perm) : isStaff;
}

export interface PermItem {
  perm?: Permission;
  anyPerm?: Permission[];
}

/** Whether a nav entry / guarded element is visible to the current permissions. */
export function canAccess(item: PermItem, has: HasPermission): boolean {
  if (item.anyPerm?.length) return item.anyPerm.some((p) => has(p));
  if (item.perm) return has(item.perm);
  return true;
}

/** Remove nav items (and empty groups) the role cannot access. */
export function filterNavGroups<T extends PermItem>(
  groups: { label: string; items: T[] }[],
  has: HasPermission,
): { label: string; items: T[] }[] {
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => canAccess(i, has)) }))
    .filter((g) => g.items.length > 0);
}

/** Permissions that unlock the Administration area (any one is enough). */
export const ADMIN_PERMISSIONS: Permission[] = [
  'user:manage',
  'team:manage',
  'workflow:manage',
  'catalog:manage',
  'webhook:manage',
  'ai:manage',
  'audit:read',
  'settings:manage',
];
