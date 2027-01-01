import { Permissions, STAFF_ROLES, type Permission } from '@resolveiq/shared';

export { STAFF_ROLES };

export interface ResourceConfig {
  /** Prisma client accessor, e.g. "cmdbAsset". */
  model: string;
  label: string;
  /** Fields searched with OR contains when ?q= is provided. */
  search?: string[];
  /** Fields allowed for exact-match filtering. */
  filters?: string[];
  /** Columns that store JSON-encoded values. */
  jsonFields?: string[];
  /** Models with deletedAt soft delete. */
  softDelete?: boolean;
  /** Automatically scope rows to the caller's tenant. */
  tenantScoped?: boolean;
  defaultSort?: string;
  /** Auto-generate a business number, e.g. "REQ-2026-000001". */
  numberPrefix?: string;
  /** Non-staff users are restricted to rows where this field equals their id. */
  ownerField?: string;
  /** Field populated with the creator on create when absent. */
  ownerCreateField?: string;
  readPerm?: Permission;
  writePerm?: Permission;
  createPerm?: Permission;
  updatePerm?: Permission;
  deletePerm?: Permission;
  /** Explicit mass-assignment whitelist (otherwise scalar fields are derived). */
  writable?: string[];
  /** Extra fields non-staff (self-service) callers may write. When set, non-staff writes are restricted to this list. */
  selfWritable?: string[];
  /** Non-staff list/read queries are forced to `{ [visibilityField]: publicValue }`. */
  visibilityField?: string;
  /** Value considered public for `visibilityField` (default PUBLIC). */
  publicValue?: string;
  /** Extra where-clause forced onto non-staff reads (e.g. only PUBLISHED articles). */
  publicWhere?: Record<string, unknown>;
  /** No create/update/delete. */
  readonly?: boolean;
}

const R = (c: ResourceConfig): ResourceConfig => ({ tenantScoped: true, ...c });

/**
 * The resource registry is the single declaration of every generic CRUD entity.
 * Custom domains (auth, incidents, AI, analytics, notifications) have their own
 * controllers; everything else is served uniformly here.
 */
export const RESOURCE_REGISTRY: Record<string, ResourceConfig> = {
  // --- Organization / identity support -------------------------------------
  departments: R({ model: 'department', label: 'Departments', search: ['name'], filters: ['name'], writePerm: Permissions.TEAM_MANAGE }),
  teams: R({ model: 'team', label: 'Teams', search: ['name'], filters: ['name'], writePerm: Permissions.TEAM_MANAGE }),
  'team-members': R({ model: 'teamMember', label: 'Team members', filters: ['teamId', 'userId', 'teamRole'], readPerm: Permissions.TEAM_MANAGE, writePerm: Permissions.TEAM_MANAGE }),
  calendars: R({ model: 'businessCalendar', label: 'Business calendars', search: ['name'], jsonFields: ['workingDays', 'holidays'], writePerm: Permissions.SLA_MANAGE, readPerm: Permissions.SLA_READ }),

  // --- Service catalog & requests ------------------------------------------
  'service-categories': R({ model: 'serviceCategory', label: 'Service categories', search: ['name'], writePerm: Permissions.CATALOG_MANAGE }),
  services: R({ model: 'service', label: 'Catalog services', search: ['name', 'shortDescription'], filters: ['categoryId', 'isActive'], jsonFields: ['formSchema'], softDelete: true, writePerm: Permissions.CATALOG_MANAGE }),
  requests: R({
    model: 'serviceRequest', label: 'Service requests', search: ['number', 'title'],
    filters: ['status', 'serviceId', 'requesterId', 'assigneeId', 'priority'],
    jsonFields: ['formData'], softDelete: true, numberPrefix: 'REQ',
    ownerField: 'requesterId', ownerCreateField: 'requesterId',
    // Self-service requesters may only edit the content they submitted; status,
    // assignment and approval fields are staff-only via the dedicated lifecycle API.
    selfWritable: ['title', 'serviceId', 'formData'],
    readPerm: Permissions.REQUEST_READ, createPerm: Permissions.REQUEST_CREATE,
    updatePerm: Permissions.REQUEST_READ,
  }),
  'request-comments': R({ model: 'requestComment', label: 'Request comments', filters: ['requestId', 'visibility'], visibilityField: 'visibility', readPerm: Permissions.REQUEST_READ }),
  approvals: R({ model: 'approval', label: 'Approvals', filters: ['targetType', 'targetId', 'status', 'approverId'], readPerm: Permissions.REQUEST_APPROVE }),

  // --- Problem management ---------------------------------------------------
  problems: R({ model: 'problem', label: 'Problems', search: ['number', 'title', 'rootCause'], filters: ['status', 'priority', 'ownerId', 'category'], softDelete: true, numberPrefix: 'PRB', readPerm: Permissions.PROBLEM_READ, writePerm: Permissions.PROBLEM_MANAGE }),
  'problem-links': R({ model: 'problemIncidentLink', label: 'Problem-incident links', filters: ['problemId', 'incidentId'], readPerm: Permissions.PROBLEM_READ }),
  'known-errors': R({ model: 'knownError', label: 'Known errors', search: ['title', 'workaround', 'rootCause'], filters: ['problemId', 'status'], readPerm: Permissions.PROBLEM_READ, writePerm: Permissions.PROBLEM_MANAGE }),

  // --- Change management ----------------------------------------------------
  changes: R({ model: 'changeRequest', label: 'Changes', search: ['number', 'title'], filters: ['status', 'type', 'risk', 'ownerId', 'requesterId'], softDelete: true, numberPrefix: 'CHG', readPerm: Permissions.CHANGE_READ, writePerm: Permissions.CHANGE_MANAGE }),
  'change-tasks': R({ model: 'changeTask', label: 'Change tasks', filters: ['changeId', 'status', 'assigneeId'], readPerm: Permissions.CHANGE_READ }),

  // --- Knowledge ------------------------------------------------------------
  'kb-categories': R({ model: 'kbCategory', label: 'Knowledge categories', search: ['name'], writePerm: Permissions.KB_MANAGE, readPerm: Permissions.KB_READ }),
  articles: R({ model: 'kbArticle', label: 'Knowledge articles', search: ['title', 'summary', 'content', 'tags'], filters: ['status', 'categoryId', 'authorId'], jsonFields: ['tags'], softDelete: true, publicWhere: { status: 'PUBLISHED' }, readPerm: Permissions.KB_READ, writePerm: Permissions.KB_CREATE }),
  'article-versions': R({ model: 'kbArticleVersion', label: 'Article versions', filters: ['articleId'], readPerm: Permissions.KB_CREATE }),
  'kb-feedback': R({ model: 'kbFeedback', label: 'Article feedback', filters: ['articleId', 'helpful'], ownerCreateField: 'userId', readPerm: Permissions.KB_CREATE, createPerm: Permissions.KB_READ }),

  // --- CMDB -----------------------------------------------------------------
  assets: R({ model: 'cmdbAsset', label: 'Assets', search: ['name', 'assetTag', 'serialNumber', 'manufacturer', 'model'], filters: ['status', 'type', 'ownerId', 'assignedToId', 'location'], jsonFields: ['configuration'], softDelete: true, readPerm: Permissions.CMDB_READ, writePerm: Permissions.CMDB_MANAGE }),
  'configuration-items': R({ model: 'configurationItem', label: 'Configuration items', search: ['name', 'ciType', 'environment'], filters: ['ciType', 'status', 'environment', 'assetId'], jsonFields: ['attributes'], softDelete: true, readPerm: Permissions.CMDB_READ, writePerm: Permissions.CMDB_MANAGE }),
  relationships: R({ model: 'ciRelationship', label: 'CI relationships', filters: ['sourceId', 'targetId', 'kind', 'sourceType', 'targetType'], readPerm: Permissions.CMDB_READ, writePerm: Permissions.CMDB_MANAGE }),
  'asset-history': R({ model: 'assetHistory', label: 'Asset history', filters: ['assetId'], readPerm: Permissions.CMDB_READ, writePerm: Permissions.CMDB_MANAGE }),

  // --- SLA ------------------------------------------------------------------
  'sla-policies': R({ model: 'slaPolicy', label: 'SLA policies', search: ['name'], filters: ['priority', 'category', 'isActive'], readPerm: Permissions.SLA_READ, writePerm: Permissions.SLA_MANAGE }),
  'sla-breaches': R({ model: 'slaBreach', label: 'SLA breaches', filters: ['incidentId', 'breachType', 'acknowledged'], readPerm: Permissions.SLA_READ, writePerm: Permissions.SLA_MANAGE }),
  'escalation-rules': R({ model: 'escalationRule', label: 'Escalation rules', filters: ['slaPolicyId', 'level', 'isActive'], writePerm: Permissions.SLA_MANAGE, readPerm: Permissions.SLA_READ }),
  escalations: R({ model: 'escalation', label: 'Escalations', filters: ['incidentId', 'level', 'resolved'], readPerm: Permissions.SLA_READ }),

  // --- Notifications templates (user notifications are custom) --------------
  'notification-templates': R({ model: 'notificationTemplate', label: 'Notification templates', search: ['key', 'subject'], filters: ['channel', 'key'], readPerm: Permissions.NOTIFICATION_MANAGE, writePerm: Permissions.NOTIFICATION_MANAGE }),

  // --- Integration / events -------------------------------------------------
  outbox: R({ model: 'outboxEvent', label: 'Outbox events', filters: ['status', 'eventType', 'aggregateType'], readonly: true, readPerm: Permissions.WEBHOOK_MANAGE }),
  webhooks: R({ model: 'webhookEndpoint', label: 'Webhook endpoints', search: ['name', 'url'], filters: ['isActive'], jsonFields: ['events'], writePerm: Permissions.WEBHOOK_MANAGE, readPerm: Permissions.WEBHOOK_MANAGE }),
  'webhook-deliveries': R({ model: 'webhookDelivery', label: 'Webhook deliveries', filters: ['endpointId', 'success', 'eventType'], readonly: true, readPerm: Permissions.WEBHOOK_MANAGE }),

  // --- Workflow & reporting -------------------------------------------------
  'workflow-rules': R({ model: 'workflowRule', label: 'Workflow rules', search: ['name'], filters: ['entity', 'event', 'isActive'], jsonFields: ['conditions', 'actions'], writePerm: Permissions.WORKFLOW_MANAGE, readPerm: Permissions.WORKFLOW_MANAGE }),
  reports: R({ model: 'reportDefinition', label: 'Report definitions', search: ['name', 'type'], filters: ['type', 'isScheduled'], jsonFields: ['config', 'recipients'], readPerm: Permissions.REPORTS_READ, writePerm: Permissions.REPORTS_MANAGE }),
  'report-executions': R({ model: 'reportExecution', label: 'Report executions', filters: ['reportId', 'status'], readonly: true, readPerm: Permissions.REPORTS_READ }),

  // --- Audit & settings -----------------------------------------------------
  'audit-logs': R({ model: 'auditLog', label: 'Audit logs', search: ['action', 'resourceType', 'resourceId', 'description'], filters: ['action', 'resourceType', 'userId'], readonly: true, readPerm: Permissions.AUDIT_READ }),
  settings: R({ model: 'systemSetting', label: 'System settings', filters: ['category', 'key'], writePerm: Permissions.SETTINGS_MANAGE, readPerm: Permissions.SETTINGS_MANAGE }),

  // --- AI governance --------------------------------------------------------
  'ai-interactions': R({ model: 'aiInteraction', label: 'AI interactions', filters: ['feature', 'provider', 'success'], readonly: true, readPerm: Permissions.AI_MANAGE }),
  'ai-prompts': R({ model: 'aiPromptTemplate', label: 'AI prompt templates', search: ['key', 'name', 'feature'], filters: ['feature', 'key', 'isActive'], writePerm: Permissions.AI_MANAGE, readPerm: Permissions.AI_MANAGE }),
  'ai-suggestions': R({ model: 'aiSuggestion', label: 'AI suggestions', filters: ['feature', 'incidentId', 'accepted'], readPerm: Permissions.AI_MANAGE, writePerm: Permissions.AI_MANAGE }),

  // --- Incident auxiliary ---------------------------------------------------
  'incident-relations': R({ model: 'incidentRelation', label: 'Incident relations', filters: ['incidentId', 'relatedIncidentId', 'type'], readPerm: Permissions.INCIDENT_ASSIGN }),
  watchers: R({ model: 'incidentWatcher', label: 'Incident watchers', filters: ['incidentId', 'userId'], ownerField: 'userId' }),
};

export function getResource(key: string): ResourceConfig | undefined {
  return RESOURCE_REGISTRY[key];
}
