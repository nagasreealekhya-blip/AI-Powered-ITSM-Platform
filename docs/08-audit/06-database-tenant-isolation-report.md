# Database & Tenant Isolation Report (read-only audit)

## Finding: No PostgreSQL Row-Level Security (P0 release blocker)

**Severity:** Critical  
**Location:** `apps/api/src/database/migrations/1735296000000-InitialSchema.ts` and `1735297000000-ITSMDomainSchema.ts`

### Root cause

Both migrations create tables with a `tenant_id UUID NOT NULL` column but contain **zero** `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` statements and **zero** `CREATE POLICY` statements. Tenant isolation is enforced only in application code:

- `IncidentsService.list()` filters `where: { tenantId: user.tenantId }` via `ticketRepo.findByTenant`.
- `IncidentsService.findOne()` checks `ticket.requesterId !== user.id` for requesters.
- `IncidentsService.update()` checks roles/assignee but does **not** re-verify `ticket.tenantId === user.tenantId` before updating.

### Why this is a release blocker

Application-level filtering is bypassable:
- Any new endpoint or service method that forgets to add `tenantId` to a `where` clause leaks data across tenants.
- Direct database access (e.g., a reporting tool, a raw SQL migration, a compromised app instance) can read any tenant's rows.
- TypeORM relations and eager loads can bypass service-layer filters.

### Required (from remediation plan)

1. Enable RLS on every tenant-owned table: `ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;`
2. Create a request-scoped database context: a NestJS middleware/interceptor that runs `SET LOCAL app.current_tenant_id = $1` within each request transaction, derived from the authenticated JWT's `tenantId`.
3. RLS policies for SELECT, INSERT, UPDATE, DELETE on every tenant-owned table, using `current_setting('app.current_tenant_id', true)`.
4. Force RLS for table owners (`ALTER TABLE ... FORCE ROW LEVEL SECURITY`) so even the application's superuser-type connection is subject to policies, or use a dedicated non-superuser application role.
5. Cross-tenant access-denial tests: create two tenants, insert rows in each, authenticate as tenant A, assert tenant B's rows are not returned and mutations on tenant B rows are rejected.
6. Background-job tenant context: SLA worker and event consumers must set tenant context before DB access.
7. Tests must run against the actual production database role (not a superuser), so RLS is genuinely exercised.

### Tables requiring RLS (from migrations)

`tenants`, `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `sessions`, `audit_logs`, `ticket_categories`, `ticket_priorities`, `tickets`, `ticket_comments`, `ticket_attachments`, `ticket_audit`, `sla_policies`, `sla_breaches`, `escalations`, `problems`, `known_errors`, `problem_incident_links`, `kb_articles`, `kb_categories`, `kb_feedback`, `change_requests`, `change_approvals`, `services`, `service_requests`, `dashboard_metrics`, `agent_performance`, `custom_reports`, `notifications`, `notification_preferences`, `webhook_endpoints`, `webhook_deliveries`.

### Note on roles table

`roles.tenant_id` is nullable (`UUID REFERENCES tenants(id)`) and system roles are inserted with `tenant_id = NULL`. RLS design must account for system roles being shared across tenants while tenant-scoped roles are isolated.

### Acceptance criteria

- [ ] RLS enabled + forced on all tenant-owned tables.
- [ ] Request-scoped `SET LOCAL app.current_tenant_id` applied on every authenticated request.
- [ ] SELECT/INSERT/UPDATE/DELETE policies exist for all tenant-owned tables.
- [ ] Application uses a non-superuser DB role subject to RLS.
- [ ] Automated cross-tenant denial tests pass (write as tenant A, read/mutate as tenant B → denied).
- [ ] Background jobs (SLA worker) set tenant context before DB writes.
- [ ] Migration applies cleanly on empty DB and on upgraded DB with RLS.
