import {
  AppWindow, Bot, CalendarClock, FileBarChart, GitBranch,
  ListChecks, Network, Package, PlugZap, ScrollText, Settings2, ShieldCheck,
  Tags, Users, Webhook, Workflow, BookOpen, AlertTriangle, Building2, Timer,
  BellRing, MessagesSquare, Link2, History, Cpu, Lightbulb, Eye, LayoutDashboard,
} from 'lucide-react';
import { Permissions, type Permission } from '@resolveiq/shared';

export type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'date' | 'datetime' | 'boolean' | 'json';

export interface FieldDef {
  name: string;
  label: string;
  type?: FieldType;
  options?: { value: string; label: string }[];
  optionsUrl?: string;
  optionValue?: string;
  optionLabel?: string | ((row: any) => string);
  required?: boolean;
  full?: boolean;
  filter?: boolean;
  placeholder?: string;
  help?: string;
  defaultValue?: any;
  rows?: number;
  min?: number;
  step?: string;
}

export interface ResourceConfig {
  key: string;
  title: string;
  singular: string;
  description?: string;
  icon?: any;
  fields: FieldDef[];
  columns?: string[];
  searchPlaceholder?: string;
  readOnly?: boolean;
  pageSize?: number;
}

// ---- Shared option sets ----------------------------------------------------
const priorityOpts = ['P1', 'P2', 'P3', 'P4'].map((v) => ({ value: v, label: v }));
const impactOpts = ['LOW', 'MEDIUM', 'HIGH'].map((v) => ({ value: v, label: v }));
const userStatusOpts = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING'].map((v) => ({ value: v, label: v }));
const yesNo = [
  { value: 'true', label: 'Yes' },
  { value: 'false', label: 'No' },
];
const userField = (name: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({
  name, label, type: 'select', optionsUrl: '/users', optionValue: 'id',
  optionLabel: (u: any) => `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email, ...extra,
});
const teamField = (name: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({
  name, label, type: 'select', optionsUrl: '/resources/teams?pageSize=100', optionValue: 'id', optionLabel: 'name', ...extra,
});

const ro = (key: string, title: string, columns: string[], icon?: any): ResourceConfig => ({
  key, title, singular: title.replace(/s$/, ''), icon, readOnly: true, columns, fields: [],
});

// ---- Registry --------------------------------------------------------------
export const RESOURCE_CONFIGS: Record<string, ResourceConfig> = {
  // Organization
  departments: {
    key: 'departments', title: 'Departments', singular: 'Department', icon: Building2,
    description: 'Organizational departments and ownership.',
    fields: [
      { name: 'name', label: 'Name', required: true, placeholder: 'e.g. IT Services' },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
      userField('managerId', 'Manager'),
    ],
  },
  teams: {
    key: 'teams', title: 'Support Teams', singular: 'Team', icon: Users,
    description: 'Support groups used for assignment and escalation.',
    fields: [
      { name: 'name', label: 'Team name', required: true },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
      userField('leadId', 'Team lead'),
      { name: 'email', label: 'Team email', placeholder: 'team@acme.local' },
    ],
  },
  'team-members': {
    key: 'team-members', title: 'Team Members', singular: 'Membership', icon: Users,
    fields: [
      teamField('teamId', 'Team', { required: true, filter: true }),
      userField('userId', 'User', { required: true }),
      { name: 'teamRole', label: 'Role', type: 'select', options: [{ value: 'MEMBER', label: 'Member' }, { value: 'LEAD', label: 'Lead' }], defaultValue: 'MEMBER' },
    ],
  },
  calendars: {
    key: 'calendars', title: 'Business Calendars', singular: 'Calendar', icon: CalendarClock,
    description: 'Working hours used by the SLA engine.',
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'timezone', label: 'Timezone', defaultValue: 'UTC' },
      { name: 'startTime', label: 'Start time', defaultValue: '09:00', placeholder: 'HH:mm' },
      { name: 'endTime', label: 'End time', defaultValue: '17:00', placeholder: 'HH:mm' },
      { name: 'workingDays', label: 'Working days (ISO 1-7 JSON)', type: 'json', full: true, defaultValue: [1, 2, 3, 4, 5] },
      { name: 'holidays', label: 'Holidays (JSON date array)', type: 'json', full: true },
      { name: 'businessHoursOnly', label: 'SLA uses business hours', type: 'boolean', defaultValue: true },
    ],
  },

  // Catalog & requests
  'service-categories': {
    key: 'service-categories', title: 'Catalog Categories', singular: 'Category', icon: Tags,
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'icon', label: 'Icon name', placeholder: 'e.g. Laptop' },
      { name: 'position', label: 'Position', type: 'number', defaultValue: 0 },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
    ],
  },
  services: {
    key: 'services', title: 'Catalog Services', singular: 'Service', icon: AppWindow,
    description: 'Requestable services with dynamic forms and approval rules.',
    fields: [
      { name: 'name', label: 'Service name', required: true, full: true },
      { name: 'shortDescription', label: 'Short description', full: true },
      { name: 'description', label: 'Full description', type: 'textarea', full: true },
      { name: 'categoryId', label: 'Category', type: 'select', optionsUrl: '/resources/service-categories?pageSize=100', optionValue: 'id', optionLabel: 'name', filter: true },
      { name: 'icon', label: 'Icon', placeholder: 'e.g. Wifi' },
      { name: 'slaMinutes', label: 'Fulfilment SLA (minutes)', type: 'number' },
      { name: 'position', label: 'Position', type: 'number', defaultValue: 0 },
      { name: 'requiresApproval', label: 'Requires approval', type: 'boolean', defaultValue: false },
      { name: 'approvalRole', label: 'Approver role', placeholder: 'TEAM_LEAD / MANAGER' },
      { name: 'isActive', label: 'Active', type: 'boolean', defaultValue: true },
      { name: 'formSchema', label: 'Form schema (JSON fields array)', type: 'json', full: true, help: 'Array of {name,label,type,required,options}' },
    ],
  },
  requests: {
    key: 'requests', title: 'Service Requests', singular: 'Request', icon: ListChecks,
    description: 'Requests raised from the service catalog.',
    columns: ['number', 'title', 'status', 'priority', 'requesterId', 'createdAt'],
    fields: [
      { name: 'title', label: 'Title', required: true, full: true },
      { name: 'serviceId', label: 'Service', type: 'select', optionsUrl: '/resources/services?pageSize=100', optionValue: 'id', optionLabel: 'name' },
      { name: 'status', label: 'Status', type: 'select', filter: true, options: ['DRAFT', 'SUBMITTED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'IN_FULFILLMENT', 'FULFILLED', 'COMPLETED', 'CANCELLED'].map((v) => ({ value: v, label: v.replace(/_/g, ' ') })), defaultValue: 'SUBMITTED' },
      { name: 'priority', label: 'Priority', type: 'select', options: priorityOpts, defaultValue: 'P3' },
      userField('requesterId', 'Requester', { required: true }),
      userField('assigneeId', 'Assignee'),
      { name: 'approvalStatus', label: 'Approval status', type: 'select', options: ['PENDING', 'APPROVED', 'REJECTED'].map((v) => ({ value: v, label: v })) },
      { name: 'approvalComment', label: 'Approval comment', type: 'textarea', full: true },
      { name: 'fulfillmentNotes', label: 'Fulfilment notes', type: 'textarea', full: true },
      { name: 'formData', label: 'Submitted form data (JSON)', type: 'json', full: true },
      { name: 'dueAt', label: 'Due at', type: 'datetime' },
    ],
  },
  'request-comments': ro('request-comments', 'Request Comments', ['requestId', 'authorId', 'visibility', 'body', 'createdAt'], MessagesSquare),
  approvals: {
    key: 'approvals', title: 'Approvals', singular: 'Approval', icon: ShieldCheck,
    fields: [
      { name: 'targetType', label: 'Target type', type: 'select', options: ['REQUEST', 'CHANGE'].map((v) => ({ value: v, label: v })), required: true },
      { name: 'targetId', label: 'Target ID', required: true },
      { name: 'step', label: 'Step', type: 'number', defaultValue: 1 },
      userField('approverId', 'Approver'),
      { name: 'status', label: 'Decision', type: 'select', filter: true, options: ['PENDING', 'APPROVED', 'REJECTED'].map((v) => ({ value: v, label: v })), defaultValue: 'PENDING' },
      { name: 'comment', label: 'Comment', type: 'textarea', full: true },
    ],
  },

  // Problems
  problems: {
    key: 'problems', title: 'Problem Records', singular: 'Problem', icon: Lightbulb,
    description: 'Root-cause investigations and known errors.',
    columns: ['number', 'title', 'status', 'priority', 'ownerId', 'createdAt'],
    fields: [
      { name: 'title', label: 'Title', required: true, full: true },
      { name: 'status', label: 'Status', type: 'select', filter: true, options: ['OPEN', 'INVESTIGATING', 'KNOWN_ERROR', 'RESOLVED', 'CLOSED'].map((v) => ({ value: v, label: v.replace(/_/g, ' ') })), defaultValue: 'OPEN' },
      { name: 'priority', label: 'Priority', type: 'select', options: priorityOpts, defaultValue: 'P3' },
      { name: 'category', label: 'Category', placeholder: 'Network / Hardware …' },
      userField('ownerId', 'Problem owner'),
      { name: 'description', label: 'Description', type: 'textarea', full: true },
      { name: 'rootCause', label: 'Root cause', type: 'textarea', full: true },
      { name: 'workaround', label: 'Workaround', type: 'textarea', full: true },
      { name: 'knownError', label: 'Known error', type: 'boolean', defaultValue: false },
      { name: 'relatedChangeId', label: 'Related change ID' },
    ],
  },
  'problem-links': {
    key: 'problem-links', title: 'Problem ↔ Incident Links', singular: 'Link', icon: Link2,
    fields: [
      { name: 'problemId', label: 'Problem ID', required: true, filter: true },
      { name: 'incidentId', label: 'Incident ID', required: true },
      userField('linkedById', 'Linked by'),
      { name: 'linkReason', label: 'Reason', full: true },
    ],
  },
  'known-errors': {
    key: 'known-errors', title: 'Known Errors', singular: 'Known Error', icon: AlertTriangle,
    fields: [
      { name: 'title', label: 'Title', required: true, full: true },
      { name: 'problemId', label: 'Problem ID' },
      { name: 'affectedService', label: 'Affected service' },
      { name: 'status', label: 'Status', type: 'select', options: ['ACTIVE', 'RESOLVED'].map((v) => ({ value: v, label: v })), defaultValue: 'ACTIVE' },
      { name: 'symptoms', label: 'Symptoms', type: 'textarea', full: true },
      { name: 'rootCause', label: 'Root cause', type: 'textarea', full: true },
      { name: 'workaround', label: 'Workaround', type: 'textarea', full: true },
    ],
  },

  // Changes
  changes: {
    key: 'changes', title: 'Change Requests', singular: 'Change', icon: GitBranch,
    description: 'CAB changes with risk, rollback and PIR.',
    columns: ['number', 'title', 'type', 'risk', 'status', 'plannedStartAt'],
    fields: [
      { name: 'title', label: 'Change title', required: true, full: true },
      { name: 'type', label: 'Type', type: 'select', filter: true, options: ['STANDARD', 'NORMAL', 'EMERGENCY'].map((v) => ({ value: v, label: v })), defaultValue: 'NORMAL' },
      { name: 'status', label: 'Status', type: 'select', filter: true, options: ['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'ROLLED_BACK', 'CLOSED'].map((v) => ({ value: v, label: v.replace(/_/g, ' ') })), defaultValue: 'DRAFT' },
      { name: 'risk', label: 'Risk', type: 'select', options: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((v) => ({ value: v, label: v })), defaultValue: 'MEDIUM' },
      { name: 'impact', label: 'Impact', type: 'select', options: impactOpts, defaultValue: 'MEDIUM' },
      { name: 'category', label: 'Category' },
      userField('requesterId', 'Requester', { required: true }),
      userField('ownerId', 'Change owner'),
      userField('assigneeId', 'Assignee'),
      { name: 'plannedStartAt', label: 'Planned start', type: 'datetime' },
      { name: 'plannedEndAt', label: 'Planned end', type: 'datetime' },
      { name: 'implementationPlan', label: 'Implementation plan', type: 'textarea', full: true },
      { name: 'rollbackPlan', label: 'Rollback plan', type: 'textarea', full: true, required: true },
      { name: 'testPlan', label: 'Test plan', type: 'textarea', full: true },
      { name: 'cabRequired', label: 'CAB approval required', type: 'boolean', defaultValue: true },
      { name: 'approvalStatus', label: 'Approval status', type: 'select', options: ['PENDING', 'APPROVED', 'REJECTED'].map((v) => ({ value: v, label: v })) },
      { name: 'postImplementationReview', label: 'Post-implementation review', type: 'textarea', full: true },
      { name: 'lessonsLearned', label: 'Lessons learned', type: 'textarea', full: true },
    ],
  },
  'change-tasks': {
    key: 'change-tasks', title: 'Change Tasks', singular: 'Task', icon: ListChecks,
    fields: [
      { name: 'changeId', label: 'Change ID', required: true, filter: true },
      { name: 'title', label: 'Task', required: true, full: true },
      userField('assigneeId', 'Assignee'),
      { name: 'status', label: 'Status', type: 'select', options: ['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((v) => ({ value: v, label: v })), defaultValue: 'PENDING' },
      { name: 'position', label: 'Order', type: 'number', defaultValue: 0 },
      { name: 'dueAt', label: 'Due', type: 'datetime' },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
    ],
  },

  // Knowledge
  'kb-categories': {
    key: 'kb-categories', title: 'KB Categories', singular: 'KB Category', icon: BookOpen,
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'parentId', label: 'Parent category ID' },
      { name: 'position', label: 'Position', type: 'number', defaultValue: 0 },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
    ],
  },
  articles: {
    key: 'articles', title: 'Knowledge Articles', singular: 'Article', icon: BookOpen,
    description: 'Published knowledge base content (use Knowledge page for reading/editing).',
    columns: ['title', 'status', 'categoryId', 'viewCount', 'helpfulCount', 'updatedAt'],
    fields: [
      { name: 'title', label: 'Title', required: true, full: true },
      { name: 'categoryId', label: 'Category', type: 'select', optionsUrl: '/resources/kb-categories?pageSize=100', optionValue: 'id', optionLabel: 'name', filter: true },
      { name: 'status', label: 'Status', type: 'select', filter: true, options: ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'].map((v) => ({ value: v, label: v.replace(/_/g, ' ') })), defaultValue: 'DRAFT' },
      userField('authorId', 'Author'),
      { name: 'summary', label: 'Summary', type: 'textarea', full: true },
      { name: 'content', label: 'Content (Markdown)', type: 'textarea', full: true, rows: 10, required: true },
      { name: 'tags', label: 'Tags (JSON array)', type: 'json', full: true },
    ],
  },
  'article-versions': ro('article-versions', 'Article Versions', ['articleId', 'version', 'title', 'editedById', 'createdAt'], History),
  'kb-feedback': ro('kb-feedback', 'Article Feedback', ['articleId', 'userId', 'helpful', 'comment', 'createdAt'], MessagesSquare),

  // CMDB
  assets: {
    key: 'assets', title: 'IT Assets', singular: 'Asset', icon: Package,
    description: 'Hardware and software asset inventory with lifecycle state.',
    columns: ['assetTag', 'name', 'type', 'status', 'location', 'assignedToId'],
    fields: [
      { name: 'name', label: 'Asset name', required: true },
      { name: 'assetTag', label: 'Asset tag' },
      { name: 'type', label: 'Type', type: 'select', filter: true, options: ['Laptop', 'Desktop', 'Monitor', 'Printer', 'Server', 'Network Device', 'Peripheral', 'Software', 'Mobile'].map((v) => ({ value: v, label: v })), defaultValue: 'Laptop' },
      { name: 'category', label: 'Category' },
      { name: 'manufacturer', label: 'Manufacturer' },
      { name: 'model', label: 'Model' },
      { name: 'serialNumber', label: 'Serial number' },
      { name: 'status', label: 'Status', type: 'select', filter: true, options: ['ORDERED', 'IN_STOCK', 'DEPLOYED', 'IN_REPAIR', 'RETIRED', 'DISPOSED'].map((v) => ({ value: v, label: v.replace(/_/g, ' ') })), defaultValue: 'IN_STOCK' },
      { name: 'location', label: 'Location' },
      { name: 'site', label: 'Site' },
      userField('ownerId', 'Owner'),
      userField('assignedToId', 'Assigned to'),
      { name: 'purchaseDate', label: 'Purchase date', type: 'date' },
      { name: 'warrantyExpiry', label: 'Warranty expiry', type: 'date' },
      { name: 'cost', label: 'Cost', type: 'number', step: '0.01' },
      { name: 'configuration', label: 'Configuration (JSON)', type: 'json', full: true },
    ],
  },
  'configuration-items': {
    key: 'configuration-items', title: 'Configuration Items', singular: 'CI', icon: Cpu,
    columns: ['name', 'ciType', 'status', 'environment', 'assetId'],
    fields: [
      { name: 'name', label: 'CI name', required: true },
      { name: 'ciType', label: 'Type', type: 'select', filter: true, options: ['Service', 'Application', 'Database', 'Server', 'Network', 'Cloud', 'Middleware'].map((v) => ({ value: v, label: v })), defaultValue: 'Service' },
      { name: 'status', label: 'Status', type: 'select', options: ['PLANNED', 'ACTIVE', 'DEPLOYED', 'MAINTENANCE', 'RETIRED'].map((v) => ({ value: v, label: v })), defaultValue: 'ACTIVE' },
      { name: 'environment', label: 'Environment', type: 'select', options: ['Production', 'Staging', 'Development', 'DR'].map((v) => ({ value: v, label: v })), filter: true },
      { name: 'assetId', label: 'Related asset ID' },
      { name: 'location', label: 'Location' },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
      { name: 'attributes', label: 'Attributes (JSON)', type: 'json', full: true },
    ],
  },
  relationships: {
    key: 'relationships', title: 'CI Relationships', singular: 'Relationship', icon: Network,
    fields: [
      { name: 'sourceId', label: 'Source ID', required: true },
      { name: 'sourceType', label: 'Source type', type: 'select', options: ['CI', 'Asset'].map((v) => ({ value: v, label: v })), defaultValue: 'CI' },
      { name: 'targetId', label: 'Target ID', required: true },
      { name: 'targetType', label: 'Target type', type: 'select', options: ['CI', 'Asset'].map((v) => ({ value: v, label: v })), defaultValue: 'CI' },
      { name: 'kind', label: 'Relationship', type: 'select', options: ['DEPENDS_ON', 'CONTAINS', 'CONNECTED_TO', 'RUNS_ON', 'HOSTS', 'RELATED_TO'].map((v) => ({ value: v, label: v.replace(/_/g, ' ') })), defaultValue: 'DEPENDS_ON', filter: true },
      { name: 'description', label: 'Description', full: true },
    ],
  },
  'asset-history': ro('asset-history', 'Asset History', ['assetId', 'action', 'fromStatus', 'toStatus', 'notes', 'createdAt'], History),

  // SLA
  'sla-policies': {
    key: 'sla-policies', title: 'SLA Policies', singular: 'SLA Policy', icon: Timer,
    fields: [
      { name: 'name', label: 'Policy name', required: true },
      { name: 'priority', label: 'Priority', type: 'select', options: priorityOpts, filter: true },
      { name: 'category', label: 'Category (optional)' },
      { name: 'responseMinutes', label: 'Response target (min)', type: 'number', required: true, defaultValue: 60 },
      { name: 'resolutionMinutes', label: 'Resolution target (min)', type: 'number', required: true, defaultValue: 480 },
      { name: 'businessHoursOnly', label: 'Business hours only', type: 'boolean', defaultValue: false },
      { name: 'calendarId', label: 'Calendar ID' },
      { name: 'escalationEnabled', label: 'Escalation enabled', type: 'boolean', defaultValue: true },
      { name: 'isActive', label: 'Active', type: 'boolean', defaultValue: true },
      { name: 'description', label: 'Description', type: 'textarea', full: true },
    ],
  },
  'sla-breaches': ro('sla-breaches', 'SLA Breaches', ['incidentId', 'breachType', 'dueAt', 'minutesOverdue', 'acknowledged', 'createdAt'], AlertTriangle),
  'escalation-rules': {
    key: 'escalation-rules', title: 'Escalation Rules', singular: 'Escalation Rule', icon: BellRing,
    fields: [
      { name: 'name', label: 'Rule name', required: true },
      { name: 'slaPolicyId', label: 'SLA policy ID' },
      { name: 'triggerAfterMinutes', label: 'Trigger after (min)', type: 'number', defaultValue: 30 },
      { name: 'level', label: 'Level', type: 'select', options: ['L1', 'L2', 'L3', 'MANAGEMENT'].map((v) => ({ value: v, label: v })), defaultValue: 'L1' },
      teamField('notifyTeamId', 'Notify team'),
      userField('notifyUserId', 'Notify user'),
      { name: 'action', label: 'Action', placeholder: 'NOTIFY / REASSIGN' },
      { name: 'isActive', label: 'Active', type: 'boolean', defaultValue: true },
    ],
  },
  escalations: ro('escalations', 'Escalations', ['incidentId', 'level', 'reason', 'resolved', 'createdAt'], BellRing),

  // Notifications / integration
  'notification-templates': {
    key: 'notification-templates', title: 'Notification Templates', singular: 'Template', icon: MessagesSquare,
    fields: [
      { name: 'key', label: 'Event key', required: true, placeholder: 'incident.assigned' },
      { name: 'channel', label: 'Channel', type: 'select', options: ['IN_APP', 'EMAIL', 'REALTIME', 'WEBHOOK'].map((v) => ({ value: v, label: v })), defaultValue: 'IN_APP' },
      { name: 'subject', label: 'Subject' },
      { name: 'body', label: 'Body', type: 'textarea', full: true, required: true },
    ],
  },
  outbox: ro('outbox', 'Outbox Events', ['eventType', 'aggregateType', 'aggregateId', 'status', 'attempts', 'createdAt'], ScrollText),
  webhooks: {
    key: 'webhooks', title: 'Webhook Endpoints', singular: 'Webhook', icon: Webhook,
    description: 'Outbound integrations with signed event delivery and retries.',
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'url', label: 'Endpoint URL', required: true, full: true, placeholder: 'https://example.com/hooks/resolveiq' },
      { name: 'secret', label: 'Signing secret' },
      { name: 'events', label: 'Events (JSON array, empty = all)', type: 'json', full: true },
      { name: 'isActive', label: 'Active', type: 'boolean', defaultValue: true },
    ],
  },
  'webhook-deliveries': ro('webhook-deliveries', 'Webhook Deliveries', ['endpointId', 'eventType', 'statusCode', 'success', 'attempts', 'createdAt'], PlugZap),

  // Automation / reporting
  'workflow-rules': {
    key: 'workflow-rules', title: 'Workflow Rules', singular: 'Workflow Rule', icon: Workflow,
    description: 'Condition → action automation evaluated on create/update.',
    fields: [
      { name: 'name', label: 'Rule name', required: true, full: true },
      { name: 'entity', label: 'Entity', type: 'select', options: ['INCIDENT', 'REQUEST', 'CHANGE'].map((v) => ({ value: v, label: v })), defaultValue: 'INCIDENT', filter: true },
      { name: 'event', label: 'Event', type: 'select', options: ['CREATE', 'UPDATE', 'TRANSITION'].map((v) => ({ value: v, label: v })), defaultValue: 'CREATE' },
      { name: 'priority', label: 'Priority (lower runs first)', type: 'number', defaultValue: 0 },
      { name: 'isActive', label: 'Active', type: 'boolean', defaultValue: true },
      { name: 'conditions', label: 'Conditions (JSON)', type: 'json', full: true, required: true, defaultValue: [{ field: 'category', operator: 'equals', value: 'Network' }] },
      { name: 'actions', label: 'Actions (JSON)', type: 'json', full: true, required: true, defaultValue: [{ type: 'SET_PRIORITY', value: 'P2' }] },
    ],
  },
  reports: {
    key: 'reports', title: 'Report Definitions', singular: 'Report', icon: FileBarChart,
    fields: [
      { name: 'name', label: 'Report name', required: true },
      { name: 'type', label: 'Type', required: true, placeholder: 'INCIDENT_SUMMARY / SLA' },
      { name: 'entity', label: 'Entity', defaultValue: 'incident' },
      { name: 'format', label: 'Format', type: 'select', options: ['CSV', 'JSON', 'PDF'].map((v) => ({ value: v, label: v })), defaultValue: 'CSV' },
      { name: 'schedule', label: 'Cron schedule', placeholder: '0 8 * * 1' },
      { name: 'isScheduled', label: 'Scheduled', type: 'boolean', defaultValue: false },
      { name: 'recipients', label: 'Recipients (JSON array or CSV)', type: 'textarea', full: true },
      { name: 'config', label: 'Report config (JSON)', type: 'json', full: true },
    ],
  },
  'report-executions': ro('report-executions', 'Report Executions', ['reportId', 'status', 'format', 'rowCount', 'createdAt'], FileBarChart),

  // Governance
  'audit-logs': ro('audit-logs', 'Audit Logs', ['createdAt', 'action', 'resourceType', 'resourceId', 'userId', 'ipAddress'], ScrollText),
  settings: {
    key: 'settings', title: 'System Settings', singular: 'Setting', icon: Settings2,
    fields: [
      { name: 'key', label: 'Key', required: true },
      { name: 'category', label: 'Category', defaultValue: 'general', filter: true },
      { name: 'value', label: 'Value', type: 'textarea', full: true },
    ],
  },
  'ai-interactions': ro('ai-interactions', 'AI Usage Log', ['createdAt', 'feature', 'provider', 'model', 'success', 'latencyMs'], Bot),
  'ai-prompts': {
    key: 'ai-prompts', title: 'AI Prompt Templates', singular: 'Prompt', icon: Bot,
    fields: [
      { name: 'key', label: 'Key', required: true },
      { name: 'version', label: 'Version', type: 'number', defaultValue: 1 },
      { name: 'name', label: 'Name', required: true },
      { name: 'feature', label: 'Feature', required: true, filter: true },
      { name: 'systemPrompt', label: 'System prompt', type: 'textarea', full: true, rows: 5, required: true },
      { name: 'userPrompt', label: 'User template', type: 'textarea', full: true, rows: 3 },
      { name: 'variables', label: 'Variables (JSON)', type: 'json', full: true },
      { name: 'isActive', label: 'Active', type: 'boolean', defaultValue: true },
    ],
  },
  'ai-suggestions': ro('ai-suggestions', 'AI Suggestions', ['createdAt', 'feature', 'incidentId', 'confidence', 'accepted'], Lightbulb),
  'incident-relations': ro('incident-relations', 'Incident Relations', ['incidentId', 'relatedIncidentId', 'type', 'createdAt'], Link2),
  watchers: ro('watchers', 'Incident Watchers', ['incidentId', 'userId', 'createdAt'], Eye),
};

export function getResourceConfig(key: string): ResourceConfig {
  return (
    RESOURCE_CONFIGS[key] ?? {
      key, title: key.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      singular: 'Record', fields: [], readOnly: true,
    }
  );
}

// ---- Navigation -------------------------------------------------------------
export interface NavItem { to: string; label: string; icon: any; match?: string[]; badge?: string; perm?: Permission; anyPerm?: Permission[] }
export interface NavGroup { label: string; items: NavItem[] }

/** Any one of these permissions unlocks the Administration area. */
export const ADMIN_NAV_PERMS: Permission[] = [
  Permissions.USER_MANAGE,
  Permissions.TEAM_MANAGE,
  Permissions.WORKFLOW_MANAGE,
  Permissions.CATALOG_MANAGE,
  Permissions.WEBHOOK_MANAGE,
  Permissions.AI_MANAGE,
  Permissions.AUDIT_READ,
  Permissions.SETTINGS_MANAGE,
];

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/incidents', label: 'Incidents', icon: AlertTriangle, perm: Permissions.INCIDENT_READ },
      { to: '/catalog', label: 'Service Catalog', icon: AppWindow },
      { to: '/requests', label: 'Requests', icon: ListChecks, perm: Permissions.REQUEST_READ },
    ],
  },
  {
    label: 'ITSM Processes',
    items: [
      { to: '/problems', label: 'Problems', icon: Lightbulb, perm: Permissions.PROBLEM_READ },
      { to: '/changes', label: 'Changes', icon: GitBranch, perm: Permissions.CHANGE_READ },
      { to: '/knowledge', label: 'Knowledge Base', icon: BookOpen, perm: Permissions.KB_READ },
      { to: '/cmdb', label: 'CMDB & Assets', icon: Network, perm: Permissions.CMDB_READ },
      { to: '/sla', label: 'SLA & Escalations', icon: Timer, perm: Permissions.SLA_READ },
    ],
  },
  {
    label: 'Insights',
    items: [{ to: '/reports', label: 'Reports & Analytics', icon: FileBarChart, perm: Permissions.REPORTS_READ }],
  },
  {
    label: 'System',
    items: [
      { to: '/notifications', label: 'Notifications', icon: BellRing, perm: Permissions.NOTIFICATION_READ },
      { to: '/admin', label: 'Administration', icon: ShieldCheck, anyPerm: ADMIN_NAV_PERMS },
    ],
  },
];
