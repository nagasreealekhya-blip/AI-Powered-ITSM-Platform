# Database Design — ResolveIQ

- **ORM**: Prisma 6 (`apps/api/prisma/schema.prisma`)
- **Development**: SQLite file `apps/api/prisma/resolveiq.db` (zero setup)
- **Production**: PostgreSQL 16 (Docker Compose) — same portable schema; the container switches the provider.
- ~50 models grouped into 13 domains. Structured values are stored as JSON-encoded `String` columns so the
  schema is identical across SQLite and Postgres.

## Conventions

- `id` = CUID primary key; business numbers (`INC/REQ/PRB/CHG-YYYY-000001`) are unique per tenant.
- Every tenant-owned table has `tenantId` (default `tenant-default`) with an index.
- Soft delete via nullable `deletedAt` on core aggregates.
- `createdAt` / `updatedAt` maintained by Prisma.
- Foreign-key-like columns are indexed; referential integrity is enforced in the service layer (the
  portable schema intentionally avoids provider-specific relation constraints to keep SQLite/Postgres parity).

## Domain groups and key tables

### Identity & access
`Tenant`, `User` (unique email, bcrypt `passwordHash`, role, status, MFA fields), `Department`, `Team`,
`TeamMember` (unique team+user), `RefreshToken` (SHA-256 hash, expiry, revocation), `LoginHistory`.

### Organization
`BusinessCalendar` (working-day JSON, start/end hours, holiday JSON).

### Incident management
`Incident` (number, title, description, status, priority, impact, urgency, category, source,
requester/assignee/team, SLA dates `responseDueAt`/`dueAt`, `firstRespondedAt`, resolved/closed/reopened
timestamps, resolution summary/code, satisfaction, `slaBreached`, duplicate fields, tags JSON),
`IncidentComment` (PUBLIC/INTERNAL), `IncidentAttachment`, `IncidentHistory` (field-level old/new),
`IncidentRelation`, `IncidentWatcher` (unique incident+user), `Escalation`.

### Service catalog & requests
`ServiceCategory`, `Service` (dynamic `formSchema` JSON, approval + SLA), `ServiceRequest` (`formData` JSON,
approval/fulfilment fields), `RequestComment`, `Approval` (polymorphic `targetType/targetId`).

### Problem management
`Problem` (rootCause, workaround, knownError), `ProblemIncidentLink` (unique problem+incident), `KnownError`.

### Change management
`ChangeRequest` (type/risk/impact, plans, schedule/actual times, CAB + PIR fields), `ChangeTask`.

### Knowledge
`KbCategory`, `KbArticle` (status, version, counts, denormalized `searchText`), `KbArticleVersion`, `KbFeedback`.

### CMDB
`CmdbAsset` (tag, type, manufacturer/model/serial, lifecycle status, location, owner/assignee, dates, cost,
configuration JSON), `ConfigurationItem` (type, environment, attributes JSON), `CiRelationship`
(polymorphic source/target + kind, unique edge), `AssetHistory`.

### SLA
`SlaPolicy` (priority/category targeting, response/resolution minutes, business-hours flag, calendar),
`SlaBreach` (RESPONSE/RESOLUTION, due/breached times, minutes overdue), `EscalationRule`.

### Engagement / integration
`Notification` (channel, status, read/sent times, link, data JSON), `NotificationPreference` (1:1 user),
`NotificationTemplate` (unique tenant+key+channel), `OutboxEvent` (aggregate/type/payload/status/attempts),
`WebhookEndpoint` (events JSON, secret), `WebhookDelivery` (status code, attempts, backoff).

### Automation & reporting
`WorkflowRule` (entity/event + `conditions` JSON + `actions` JSON + priority),
`ReportDefinition` (config/recipients JSON, schedule), `ReportExecution`.

### AI governance
`AiInteraction` (feature/provider/model/tokens/latency/success/I/O), `AiPromptTemplate` (key+version unique),
`AiSuggestion` (feature, JSON suggestion, confidence, accepted).

### Audit & settings
`AuditLog` (actor, action, resource, metadata JSON, IP/UA/requestId), `SystemSetting` (unique tenant+key).

## Key indexes

Indexes exist on: tenant, status, priority, assignee/requester, category, created date, foreign-key columns
(`incidentId`, `problemId`, `articleId`, `endpointId`, `userId`), outbox `(status, availableAt)`,
notifications `(userId, readAt)`, and audit `(resourceType, resourceId)` / `(createdAt)`.

## ER overview (logical)

```
Tenant 1—* User *—* Team (TeamMember) ; User *—1 Department
User 1—* Incident (requester/assignee)
Incident 1—* IncidentComment | IncidentAttachment | IncidentHistory | IncidentWatcher
Incident *—* Incident (IncidentRelation / duplicateOf)
Problem 1—* ProblemIncidentLink *—1 Incident ; Problem 1—* KnownError
ChangeRequest 1—* ChangeTask ; Approval *—1 ChangeRequest/ServiceRequest
Service 1—* ServiceRequest 1—* RequestComment
KbCategory 1—* KbArticle 1—* KbArticleVersion | KbFeedback
CmdbAsset 1—* ConfigurationItem ; CiRelationship (CI/Asset ↔ CI/Asset)
SlaPolicy 1—* SlaBreach (Incident) ; EscalationRule ; BusinessCalendar
Incident 1—* Notification ; OutboxEvent 1—* WebhookDelivery (via WebhookEndpoint)
```

For a visual ER diagram, generate one from Prisma (e.g. `prisma-dbml-generator` or Prisma Studio) and export
to `docs/er-diagram.png`.
