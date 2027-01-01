# Administrator Guide — ResolveIQ

Administration lives under **Administration** in the sidebar (requires `ADMIN`/`SUPER_ADMIN`; some tabs
also allow managers/leads per the permission matrix). Most tabs are generated from the same resource engine,
so list/search/create/edit/delete behave consistently.

## 1. Users & roles

**Administration → Users**

- Add users with email, temporary password, first/last name, role, status, job title, team and department.
- Edit a user to change role/status/team or set a new password.
- Delete (deactivate) a user — this soft-deletes and sets status `INACTIVE`; the account cannot sign in.

Roles and key permissions (full matrix: `packages/shared/permissions.ts`):

| Role | Scope |
|---|---|
| `END_USER` | Create/track own incidents & requests, read KB/CMDB, use AI |
| `AGENT` | Work all incidents, comments/internal notes, problems, changes, KB authoring, CMDB |
| `TEAM_LEAD` | Everything agents can + assign/delete, approvals, publish KB, SLA config, reports |
| `MANAGER` | Broad operational access incl. reports and most configuration |
| `ADMIN` / `SUPER_ADMIN` | All permissions including users, roles, settings, workflows, webhooks, AI governance, audit |

## 2. Teams & departments

- **Teams** tab → create teams (e.g. Network Ops), set a lead and contact email.
- **Team Members** resource (`/resource/team-members`) links users to teams with `MEMBER`/`LEAD`.
- **Departments** tab manages the department list; assign users in the Users editor.

## 3. Service catalog

**Administration → Catalog** (or the `services` resource):

- Create categories first (`service-categories`).
- Create a service with name, description, category, SLA minutes, approval requirement/role and a
  **form schema** JSON array, e.g.:

```json
[
  { "name": "device", "label": "Device", "type": "select", "required": true,
    "options": ["Corporate laptop", "Personal device"] },
  { "name": "reason", "label": "Business reason", "type": "textarea", "required": true }
]
```

Supported field types: `text`, `textarea`, `number`, `select`, `date`, `email`. Toggle **Active** to publish.

## 4. SLA & calendars

**SLA & Escalations** module:

- **Policies**: set response/resolution minutes per priority (and optionally category), business-hours flag and calendar.
- **Calendars**: define working days (ISO 1–7), start/end time and holiday dates (JSON arrays).
- **Escalation rules**: trigger after N minutes, choose level and notify a user/team.
- **Breaches** are recorded automatically; acknowledge/report via the `sla-breaches` resource and CSV export.

## 5. Workflow automation

**Administration → Workflow Rules** (`workflow-rules`):

```json
// conditions
[{ "field": "category", "operator": "equals", "value": "Network" }]
// actions
[{ "type": "ASSIGN_TEAM", "teamId": "team-net" }, { "type": "SET_PRIORITY", "value": "P2" }]
```

Rules are ordered by `priority` and evaluated on create/update. Keep rules idempotent and test on a sample record.

## 6. Notifications & templates

- **Notification templates** (`notification-templates`) define channel-specific subject/body text by key.
- User preferences are managed by users in Profile; defaults are created automatically.
- The in-app + realtime channels are built in. Email delivery uses nodemailer: set `SMTP_HOST`, `SMTP_PORT`,
  `SMTP_SECURE`, `SMTP_USER`/`SMTP_PASS` and `EMAIL_FROM` (with `EMAIL_NOTIFICATIONS_ENABLED=true`). Without
  `SMTP_HOST`, mail is routed to an in-memory JSON transport so nothing leaves the machine.

## 7. Webhooks & integration

**Administration → Webhooks**:

- Add a name, HTTPS endpoint URL, optional signing secret and an event allow-list (JSON array; empty = all).
- Every domain event is written to the **outbox**; the publisher delivers to matching endpoints with
  exponential backoff (up to 10 attempts). Inspect **Webhook Deliveries** for status codes/responses.
- Verify signatures using the shared secret and the `X-ResolveIQ-Event` header.

## 8. AI governance

**Administration → AI Governance**:

- **Provider status** cards show local/Ollama/OpenAI availability and active models.
- **Prompt templates** (`ai-prompts`) are versioned key/feature prompts (activate the version you want).
- **AI usage log** (`ai-interactions`) records feature, provider, latency, success and token counts.
- Configure provider/model/keys in `apps/api/.env` (`AI_PROVIDER`, `OLLAMA_*`, `OPENAI_API_KEY`).
- The local engine guarantees availability; treat AI output as advisory and require human confirmation for destructive actions.

## 9. Audit, reports & settings

- **Audit Logs** (`audit-logs`) are read-only and filterable by action/resource/user.
- **Reports** defines scheduled/exportable reports; use **Reports & Analytics** for CSV exports.
- **Settings** (`settings`) stores key/value configuration by category.

## 10. Data & maintenance

- Use **CSV export** for backups of any domain.
- SQLite: back up `apps/api/prisma/resolveiq.db`; Postgres: use `pg_dump`.
- Soft-deleted records remain in the database; define a retention job for `audit_logs`, `outbox_events`,
  `webhook_deliveries`, `sla_breaches` and notifications.
- After schema changes: `npm run db:push` (dev) or create/apply Prisma migrations (prod).
