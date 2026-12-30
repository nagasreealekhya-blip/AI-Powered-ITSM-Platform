# 09 — Database & Tenant Isolation Report

## 1. Schema overview (verified from migrations)

Only two migrations exist, both in `apps/api/src/database/migrations/`:

| Migration | Tables / content |
|---|---|
| `1735296000000-InitialSchema.ts` | `tenants`, `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `sessions`, `audit_logs`; seeds roles/permissions; indexes; `down()` drops the 8 tables |
| `1735297000000-ITSMDomainSchema.ts` | `ticket_categories`, `ticket_priorities`, `tickets`, `ticket_comments`, `ticket_attachments`, `ticket_audit`, `sla_policies`, `sla_events`/breaches, `problems`, `known_errors`, `problem_incident_links`, `kb_categories`, `kb_articles`, `kb_feedback`, `services`, `service_requests`, `service_request_items`, `changes`, `change_approvals`, `change_tasks`, `notifications`, `notification_preferences`, `webhooks`, `analytics_*`; ~30 tables |

Observations:
- Domain tables predominantly carry `tenant_id UUID` with FKs and indexes; uniqueness on users is `(tenant_id, email)` (verify exact constraint in InitialSchema).
- Child tables (`ticket_comments`, `ticket_attachments`, `ticket_audit`, join tables) may or may not carry `tenant_id`; isolation for them depends on parent joins.
- One `down()` bug: `1735297000000-ITSMDomainSchema.ts` drops `kb_articles` twice (lines ~677 and ~679) and relies on an ordering that must be re-verified after schema changes.
- No `migrations` tracking table exists until TypeORM runs; no `data-source.ts` exists for the CLI (see DEF-006).

## 2. Row-Level Security (RLS): ABSENT

Executed verification:
```
Select-String -Path apps\api\src\database\migrations\*.ts -Pattern 'RLS|ROW LEVEL|POLICY|FORCE ROW'
-> only match: policy_id UUID NOT NULL REFERENCES sla_policies(id)   (not RLS)
grep AsyncLocalStorage|SET LOCAL|set_config|app.tenant across apps/api/src -> 0 matches
```
Findings:
- No `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, no `FORCE ROW LEVEL SECURITY`, no
  `CREATE POLICY` in any migration.
- No request-scoped tenant DB context (`AsyncLocalStorage`, `SET LOCAL app.current_tenant_id`,
  or query-runner transaction wrapper).
- No non-owner runtime DB role is configured: compose uses `POSTGRES_USER=itsm_user` (table owner
  or superuser in the dev DB). Even if RLS were added, table owners bypass RLS unless `FORCE ROW
  LEVEL SECURITY` is used and the runtime role is not a superuser.
- Background jobs (SLA/events) have no tenant context propagation.

**Status: 0% database-enforced multi-tenancy.** Tenant isolation relies entirely on ad-hoc
`where: { tenantId }` clauses in application code, which are inconsistent.

## 3. Application-level isolation gaps

- `apps/api/src/modules/incidents/incidents.service.ts`
  - `findOne(id, user)` → `where: { id }` (line 213). No tenant predicate / post-load check.
  - `update(id, dto, user)` → `where: { id }` (line 248). Also does not validate that
    `assigneeId`/`categoryId`/`priorityId` belong to the caller's tenant.
  - `addComment(ticketId, dto, author)` → ticket loaded with `{ id }` only (line ~376+).
  - `uploadAttachment(ticketId, ...)` → same pattern; storage path uses `ticketId` + original
    filename.
  - `findByTenant` is used for lists, but detail/mutation paths are unscoped.
- `JwtStrategy.validate()` drops `tenantId`, so even the ad-hoc filters that exist receive
  `undefined` in the real request path (DEF-001). In practice guards pass `user` with no tenant.
- Registration hardcodes tenant `00000000-0000-0000-0000-000000000001`
  (`auth.service.ts`), and login/user lookups query by email globally (not `(tenantId, email)`).
- AI service trusts a caller-supplied `tenantId` (`TriageRequest`, `ChatbotMessage`) with no
  authentication; chatbot queries NestJS KB endpoint with that tenantId.
- Other services (catalog, changes, kb, problems, notifications, sla) use `user.tenantId` in
  queries but rely on the same broken request context and were not exhaustively audited for every
  unscoped `findOne`; treat all mutation/detail endpoints as suspect until covered by tests.

## 4. Access-control shape mismatch (related)

JWT `roles` are strings, but `incidents.service.ts` checks `user.roles.some(r => r.name ===
'requester')`. With string roles this is always false, so requester restrictions (e.g., "only
see own tickets", "cannot reassign") silently do not apply. Some services likely also read
`user.roles[].permissions` which is undefined. This weakens RBAC even after `tenantId` is
restored. `PermissionsGuard` checks `user.permissions` which is always `[]` today → 403 on every
permission-decorated route.

## 5. Configuration & migration path defects

- `validation.ts` requires `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME`;
  `configuration.ts` reads `DATABASE_HOST/PORT/USER/PASSWORD/NAME`; `.env.example` uses `DB_*`;
  `seed.ts` builds its own `DataSource` reading `DB_*`; compose passes only `DATABASE_URL`.
- `ConfigModule.forRoot()` does not set `envFilePath`, so `.env.development` created per README
  is never loaded.
- `migration:run` = `npx typeorm migration:run` fails with exit 1 (`-d` required). No
  `data-source.ts`/`ormconfig` present.
- Nothing in the repo verifies `migration:run` + `migration:revert` in CI (no migration job found).

## 6. Backup / DR / retention

- No backup scripts (`pg_dump`/WAL/binlog) or scheduled jobs in `scripts/` or k8s CronJobs.
- `docs/05-devops/deployment-guide.md` documents backup conceptually, but no executable or test
  exists.
- No partition/retention policy for growing tables (`audit_logs`, `tickets`, `notifications`).
- No restore drill evidence.

## 7. Recommended remediation (ordered)

1. **Create `apps/api/src/database/data-source.ts`** reading one unified config; wire
   `package.json` migration/seed scripts to it (`-d ...`), and make app/seed/CLI share it.
2. **Unify env names** in `validation.ts`, `configuration.ts`, `.env.example`, compose, CI, k8s.
3. **Tenant context:** add middleware + interceptor (or repository wrapper) that resolves
   tenantId from verified JWT and runs each request/worker unit in a transaction with
   `SET LOCAL app.current_tenant_id = $1`.
4. **RLS migration:** `ENABLE` + `FORCE ROW LEVEL SECURITY` on every tenant-owned table; policies
   with `USING` + `WITH CHECK` on `current_setting('app.current_tenant_id', true)::uuid`;
   child tables either carry `tenant_id` or policy joins parent; explicit policy for shared
   metadata (permissions/global roles) if any.
5. **Non-owner runtime role:** create `app_runtime` (NOSUPERUSER NOBYPASSRLS) used by the API;
   migrations run as owner. Verify with `SELECT relrowsecurity, relforcerowsecurity`.
6. **Close app-level gaps:** add `tenantId` predicates + post-load assertions in every service;
   validate cross-entity FK tenant ownership (assignee, category, priority, related tickets);
   fix role/permission shape; fix registration tenant binding and login lookup.
7. **Tests:** cross-tenant test suite at service, HTTP, and raw-SQL (runtime role) levels; missing
   tenant context returns zero rows/error; worker context test; migration up/down/up test.
8. **Backups:** scripted `pg_dump`/base backup + restore test job with checksum verification; run
   restore drill and archive evidence; retention policy for audit/notifications.

## 8. Acceptance criteria

- All tenant-owned tables report `relrowsecurity = true AND relforcerowsecurity = true`.
- API runtime DB role cannot read or write another tenant's rows via raw SQL, even with a
  guessed UUID.
- Every request handler and background job executes with tenant context set (verified by test).
- Cross-tenant GET/PATCH/comment/attachment attempts return 404/403 with no data leakage.
- `npm run migration:run` succeeds on an empty database and `migration:revert` reverses cleanly;
  seed is idempotent; CI proves both.
- Backup + restore drill passes and is documented with evidence.

## 9. Required test evidence

- Migration test output (fresh DB up/down/up), runtime-role RLS query output.
- Automated cross-tenant integration suite results (all passing) covering read, update, comment,
  attachment, related-entity assignment, search/list.
- Raw SQL negative tests executed as non-superuser app role.
- Worker tenant-context test.
- Backup/restore drill log with row-count/checksum verification.
