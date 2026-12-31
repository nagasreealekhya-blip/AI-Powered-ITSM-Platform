/**
 * ResolveIQ — shared domain enums.
 * Stored as plain strings in the database (portable across SQLite/PostgreSQL);
 * these constants are the single source of truth for API and UI.
 */

export const UserRole = {
  END_USER: 'END_USER',
  AGENT: 'AGENT',
  TEAM_LEAD: 'TEAM_LEAD',
  MANAGER: 'MANAGER',
  ADMIN: 'ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const UserStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  SUSPENDED: 'SUSPENDED',
  PENDING: 'PENDING',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const Impact = { LOW: 'LOW', MEDIUM: 'MEDIUM', HIGH: 'HIGH' } as const;
export type Impact = (typeof Impact)[keyof typeof Impact];

export const Urgency = { LOW: 'LOW', MEDIUM: 'MEDIUM', HIGH: 'HIGH' } as const;
export type Urgency = (typeof Urgency)[keyof typeof Urgency];

/** Priority is derived from impact x urgency but can be overridden. */
export const Priority = { P1: 'P1', P2: 'P2', P3: 'P3', P4: 'P4' } as const;
export type Priority = (typeof Priority)[keyof typeof Priority];

export const IncidentStatus = {
  NEW: 'NEW',
  TRIAGED: 'TRIAGED',
  IN_PROGRESS: 'IN_PROGRESS',
  PENDING: 'PENDING',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
  REOPENED: 'REOPENED',
} as const;
export type IncidentStatus = (typeof IncidentStatus)[keyof typeof IncidentStatus];

export const TicketSource = {
  PORTAL: 'PORTAL',
  EMAIL: 'EMAIL',
  PHONE: 'PHONE',
  CHAT: 'CHAT',
  MONITORING: 'MONITORING',
  API: 'API',
  WALK_IN: 'WALK_IN',
} as const;
export type TicketSource = (typeof TicketSource)[keyof typeof TicketSource];

export const CommentVisibility = { PUBLIC: 'PUBLIC', INTERNAL: 'INTERNAL' } as const;
export type CommentVisibility = (typeof CommentVisibility)[keyof typeof CommentVisibility];

export const ProblemStatus = {
  OPEN: 'OPEN',
  INVESTIGATING: 'INVESTIGATING',
  KNOWN_ERROR: 'KNOWN_ERROR',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
} as const;
export type ProblemStatus = (typeof ProblemStatus)[keyof typeof ProblemStatus];

export const ChangeType = { STANDARD: 'STANDARD', NORMAL: 'NORMAL', EMERGENCY: 'EMERGENCY' } as const;
export type ChangeType = (typeof ChangeType)[keyof typeof ChangeType];

export const ChangeStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SCHEDULED: 'SCHEDULED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  ROLLED_BACK: 'ROLLED_BACK',
  CLOSED: 'CLOSED',
} as const;
export type ChangeStatus = (typeof ChangeStatus)[keyof typeof ChangeStatus];

export const RiskLevel = { LOW: 'LOW', MEDIUM: 'MEDIUM', HIGH: 'HIGH', CRITICAL: 'CRITICAL' } as const;
export type RiskLevel = (typeof RiskLevel)[keyof typeof RiskLevel];

export const RequestStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  IN_FULFILLMENT: 'IN_FULFILLMENT',
  FULFILLED: 'FULFILLED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type RequestStatus = (typeof RequestStatus)[keyof typeof RequestStatus];

export const ArticleStatus = {
  DRAFT: 'DRAFT',
  IN_REVIEW: 'IN_REVIEW',
  PUBLISHED: 'PUBLISHED',
  ARCHIVED: 'ARCHIVED',
} as const;
export type ArticleStatus = (typeof ArticleStatus)[keyof typeof ArticleStatus];

export const AssetStatus = {
  ORDERED: 'ORDERED',
  IN_STOCK: 'IN_STOCK',
  DEPLOYED: 'DEPLOYED',
  IN_REPAIR: 'IN_REPAIR',
  RETIRED: 'RETIRED',
  DISPOSED: 'DISPOSED',
} as const;
export type AssetStatus = (typeof AssetStatus)[keyof typeof AssetStatus];

export const CiStatus = {
  PLANNED: 'PLANNED',
  ACTIVE: 'ACTIVE',
  DEPLOYED: 'DEPLOYED',
  MAINTENANCE: 'MAINTENANCE',
  RETIRED: 'RETIRED',
} as const;
export type CiStatus = (typeof CiStatus)[keyof typeof CiStatus];

export const RelationshipType = {
  DEPENDS_ON: 'DEPENDS_ON',
  CONTAINS: 'CONTAINS',
  CONNECTED_TO: 'CONNECTED_TO',
  RUNS_ON: 'RUNS_ON',
  HOSTS: 'HOSTS',
  RELATED_TO: 'RELATED_TO',
} as const;
export type RelationshipType = (typeof RelationshipType)[keyof typeof RelationshipType];

export const NotificationChannel = {
  IN_APP: 'IN_APP',
  EMAIL: 'EMAIL',
  REALTIME: 'REALTIME',
  WEBHOOK: 'WEBHOOK',
} as const;
export type NotificationChannel = (typeof NotificationChannel)[keyof typeof NotificationChannel];

export const NotificationStatus = { PENDING: 'PENDING', SENT: 'SENT', READ: 'READ', FAILED: 'FAILED' } as const;
export type NotificationStatus = (typeof NotificationStatus)[keyof typeof NotificationStatus];

export const EscalationLevel = { L1: 'L1', L2: 'L2', L3: 'L3', MANAGEMENT: 'MANAGEMENT' } as const;
export type EscalationLevel = (typeof EscalationLevel)[keyof typeof EscalationLevel];

export const AiProviderKind = { LOCAL: 'LOCAL', OLLAMA: 'OLLAMA', OPENAI: 'OPENAI' } as const;
export type AiProviderKind = (typeof AiProviderKind)[keyof typeof AiProviderKind];

export const AiFeature = {
  TRIAGE: 'TRIAGE',
  TROUBLESHOOT: 'TROUBLESHOOT',
  ROOT_CAUSE: 'ROOT_CAUSE',
  KNOWLEDGE_CHAT: 'KNOWLEDGE_CHAT',
  DRAFT_REPLY: 'DRAFT_REPLY',
  DUPLICATE_DETECTION: 'DUPLICATE_DETECTION',
  COPILOT: 'COPILOT',
  INSIGHTS: 'INSIGHTS',
  KB_GENERATION: 'KB_GENERATION',
} as const;
export type AiFeature = (typeof AiFeature)[keyof typeof AiFeature];

export const ReportFormat = { CSV: 'CSV', JSON: 'JSON', PDF: 'PDF' } as const;
export type ReportFormat = (typeof ReportFormat)[keyof typeof ReportFormat];

export const AuditAction = {
  CREATE: 'CREATE',
  READ: 'READ',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
  LOGIN: 'LOGIN',
  LOGOUT: 'LOGOUT',
  EXPORT: 'EXPORT',
  APPROVE: 'APPROVE',
  REJECT: 'REJECT',
  ASSIGN: 'ASSIGN',
  TRANSITION: 'TRANSITION',
  AI_GENERATE: 'AI_GENERATE',
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

/** Incident status transition graph (single source of truth for backend + UI). */
export const INCIDENT_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  NEW: ['TRIAGED', 'IN_PROGRESS', 'CLOSED'],
  TRIAGED: ['IN_PROGRESS', 'PENDING', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['PENDING', 'RESOLVED', 'REOPENED'],
  PENDING: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['CLOSED', 'REOPENED'],
  CLOSED: ['REOPENED'],
  REOPENED: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
};

/** Impact x Urgency -> Priority matrix (ITIL-style). */
export const PRIORITY_MATRIX: Record<Impact, Record<Urgency, Priority>> = {
  HIGH: { HIGH: 'P1', MEDIUM: 'P1', LOW: 'P2' },
  MEDIUM: { HIGH: 'P1', MEDIUM: 'P2', LOW: 'P3' },
  LOW: { HIGH: 'P2', MEDIUM: 'P3', LOW: 'P4' },
};

export const PRIORITY_SLA_MINUTES: Record<Priority, { response: number; resolution: number }> = {
  P1: { response: 15, resolution: 240 },
  P2: { response: 60, resolution: 480 },
  P3: { response: 240, resolution: 1440 },
  P4: { response: 480, resolution: 4320 },
};

export function computePriority(impact: Impact, urgency: Urgency): Priority {
  return PRIORITY_MATRIX[impact]?.[urgency] ?? 'P3';
}

/** Roles that belong to the support organization (see all tickets, internal notes). */
export const STAFF_ROLES: string[] = [
  UserRole.AGENT,
  UserRole.TEAM_LEAD,
  UserRole.MANAGER,
  UserRole.ADMIN,
  UserRole.SUPER_ADMIN,
];
