import { UserRole } from './enums';

/**
 * Fine-grained permission keys. A permission is "<domain>:<action>".
 * The API guard checks these; the web app uses the same map for nav/actions.
 */
export const Permissions = {
  // Incidents
  INCIDENT_READ: 'incident:read',
  INCIDENT_CREATE: 'incident:create',
  INCIDENT_UPDATE: 'incident:update',
  INCIDENT_DELETE: 'incident:delete',
  INCIDENT_ASSIGN: 'incident:assign',
  INCIDENT_RESOLVE: 'incident:resolve',
  INCIDENT_COMMENT_INTERNAL: 'incident:comment:internal',
  INCIDENT_MANAGE_ALL: 'incident:manage-all',

  // Service requests & catalog
  REQUEST_READ: 'request:read',
  REQUEST_CREATE: 'request:create',
  REQUEST_APPROVE: 'request:approve',
  REQUEST_FULFILL: 'request:fulfill',
  CATALOG_MANAGE: 'catalog:manage',

  // Problems
  PROBLEM_READ: 'problem:read',
  PROBLEM_MANAGE: 'problem:manage',

  // Changes
  CHANGE_READ: 'change:read',
  CHANGE_CREATE: 'change:create',
  CHANGE_APPROVE: 'change:approve',
  CHANGE_MANAGE: 'change:manage',

  // Knowledge
  KB_READ: 'kb:read',
  KB_CREATE: 'kb:create',
  KB_PUBLISH: 'kb:publish',
  KB_MANAGE: 'kb:manage',

  // CMDB
  CMDB_READ: 'cmdb:read',
  CMDB_MANAGE: 'cmdb:manage',

  // SLA
  SLA_READ: 'sla:read',
  SLA_MANAGE: 'sla:manage',

  // Reports / analytics
  REPORTS_READ: 'reports:read',
  REPORTS_MANAGE: 'reports:manage',

  // AI
  AI_USE: 'ai:use',
  AI_MANAGE: 'ai:manage',

  // Notifications
  NOTIFICATION_READ: 'notification:read',
  NOTIFICATION_MANAGE: 'notification:manage',

  // Admin / identity
  USER_MANAGE: 'user:manage',
  TEAM_MANAGE: 'team:manage',
  ROLE_MANAGE: 'role:manage',
  SETTINGS_MANAGE: 'settings:manage',
  AUDIT_READ: 'audit:read',
  WEBHOOK_MANAGE: 'webhook:manage',
  WORKFLOW_MANAGE: 'workflow:manage',
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];

const ALL: Permission[] = Object.values(Permissions);

const END_USER_PERMISSIONS: Permission[] = [
  Permissions.INCIDENT_READ, // scoped to own tickets in the service layer
  Permissions.INCIDENT_CREATE,
  Permissions.INCIDENT_UPDATE,
  Permissions.REQUEST_READ,
  Permissions.REQUEST_CREATE,
  Permissions.KB_READ,
  Permissions.CMDB_READ,
  Permissions.AI_USE,
  Permissions.NOTIFICATION_READ,
];

const AGENT_PERMISSIONS: Permission[] = [
  ...END_USER_PERMISSIONS,
  Permissions.INCIDENT_ASSIGN,
  Permissions.INCIDENT_RESOLVE,
  Permissions.INCIDENT_COMMENT_INTERNAL,
  Permissions.REQUEST_FULFILL,
  Permissions.PROBLEM_READ,
  Permissions.PROBLEM_MANAGE,
  Permissions.CHANGE_READ,
  Permissions.CHANGE_CREATE,
  Permissions.KB_CREATE,
  Permissions.CMDB_MANAGE,
  Permissions.SLA_READ,
  Permissions.REPORTS_READ,
];

const TEAM_LEAD_PERMISSIONS: Permission[] = [
  ...AGENT_PERMISSIONS,
  Permissions.INCIDENT_MANAGE_ALL,
  Permissions.INCIDENT_DELETE,
  Permissions.REQUEST_APPROVE,
  Permissions.CHANGE_APPROVE,
  Permissions.KB_PUBLISH,
  Permissions.SLA_MANAGE,
  Permissions.REPORTS_MANAGE,
  Permissions.TEAM_MANAGE,
];

const MANAGER_EXCLUDED: Permission[] = [
  Permissions.ROLE_MANAGE,
  Permissions.SETTINGS_MANAGE,
  Permissions.WORKFLOW_MANAGE,
  Permissions.AI_MANAGE,
];

const MANAGER_PERMISSIONS: Permission[] = ALL.filter((p) => !MANAGER_EXCLUDED.includes(p));

/**
 * Role -> permission set. Higher roles inherit broad access; END_USER is
 * intentionally limited to self-service.
 */
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.END_USER]: END_USER_PERMISSIONS,
  [UserRole.AGENT]: AGENT_PERMISSIONS,
  [UserRole.TEAM_LEAD]: TEAM_LEAD_PERMISSIONS,
  [UserRole.MANAGER]: MANAGER_PERMISSIONS,
  [UserRole.ADMIN]: [...ALL],
  [UserRole.SUPER_ADMIN]: [...ALL],
};

export function roleHasPermission(role: string | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  const set = ROLE_PERMISSIONS[role as UserRole];
  if (!set) return false;
  return set.includes(permission);
}

export function permissionsForRole(role: string): Permission[] {
  return ROLE_PERMISSIONS[role as UserRole] ?? [];
}
