# 02 — Architecture Assessment

## 1. Intended architecture (as documented and scaffolded)

```
React + TypeScript (Vite)
        |
   NestJS API (modular monolith)
   Auth | Incidents | Problems | Changes | Catalog | SLA | KB | Analytics | Notifications | AI client
        |
PostgreSQL 15   Redis 7   RabbitMQ   MinIO
        |
FastAPI AI service (triage, chatbot, KB generation, prediction, anomaly)
        |
Prometheus / Grafana / Loki / Alertmanager / Jaeger
```

## 2. Strengths

- **Correct architectural direction:** a modular monolith is appropriate for this scope; no unnecessary microservice sprawl. Bounded contexts map cleanly to modules.
- **Clear separation of concerns in code structure:** controllers, services, repositories, DTOs, entities, guards, interceptors under `apps/api/src`.
- **Real domain schema:** two substantial migrations covering ~30 tables with tenant_id columns, FKs, composite unique constraints, and indexes.
- **AI service isolation:** separate FastAPI process with a plausible ML design (sentence-transformers embeddings + calibrated sklearn classifiers, confidence thresholds, human-in-the-loop flag).
- **Operational intent:** health endpoints, Prometheus metrics middleware, OpenTelemetry hooks in API and AI, Grafana/Prometheus/Alertmanager configs, k8s base + overlays.
- **Documentation breadth:** architecture, ADRs 000-010, security policy, test strategy, deployment guide, user/admin guides, coding standards.

## 3. Critical architectural gaps (verified)

### 3.1 Identity/authorization context is not propagated
`JwtStrategy.validate()` (`apps/api/src/modules/auth/strategies/jwt.strategy.ts:17-23`) returns only
`{ id, email, roles }`:
- `tenantId` is dropped; almost every service query requires `user.tenantId`.
- `permissions` is dropped; `PermissionsGuard` reads `user.permissions` and throws 403 for every
  permission-annotated route.
- `roles` are JWT strings, but services branch on `user.roles.some(r => r.name === 'requester')`
  and `r.permissions...` (object shape) — so those RBAC checks never match, silently disabling
  requester restrictions.
- The strategy accepts only `Authorization: Bearer`; the frontend sends only HttpOnly cookies.
  There is no cookie extractor and no `cookie-parser` middleware. The browser session flow is
  therefore non-functional end-to-end.

**Architectural fix:** one authoritative `RequestUser` contract (`id, email, tenantId, roles[]`,
`permissions[]`) populated in the JWT strategy; cookie extraction (or switch frontend to bearer);
guards fail closed; services accept an explicit `TenantContext`; forbid role/permission checks on
undefined.

### 3.2 Multi-tenancy is application-only and inconsistent
- No PostgreSQL RLS anywhere; no `SET LOCAL app.current_tenant_id`; no `AsyncLocalStorage`
  tenant context. The only tenant controls are ad-hoc `where: { tenantId }` clauses in selected
  repositories/services.
- Several service paths skip tenant filtering: `incidents.service.ts` `findOne()` (line 213),
  `update()` (line 248), `addComment()` (line 376) query `{ id }` only; `uploadAttachment()` does
  too.
- Registration hardcodes tenant `00000000-0000-0000-0000-000000000001`; login looks up users by
  global `email` even though the unique constraint is `(tenant_id, email)`.
- AI endpoints accept `tenantId` from the caller (and the AI service is unauthenticated).
- Background jobs/workers (SLA worker) have no request context mechanism for tenant scoping.

### 3.3 Startup and bootstrap path is broken
- `validation.ts` requires `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME`;
  `configuration.ts` reads `DATABASE_HOST/USER/PASSWORD/NAME`; `.env.example` defines `DB_*`
  names; `docker-compose.yml` provides only `DATABASE_URL` to the API. Result: validation fails
  or the app connects to wrong host with empty password depending on entry point.
- `ConfigModule.forRoot()` has no `envFilePath`; default loads `.env`, while docs instruct copying
  to `.env.development`.
- `migration:run` = `npx typeorm migration:run` with no `-d` data source; there is no data-source
  file or `ormconfig`. TypeORM CLI errors (`-d` required). `seed.ts` builds its own DataSource and
  reads `DB_*` (different names again).

### 3.4 Auth/session design weaknesses
- Refresh tokens are stored as bcrypt hashes in `sessions`, but `refresh()` looks up by `userId`
  only and never compares the supplied token to `refreshTokenHash`; no token family/reuse
  detection; `refresh()` deletes all sessions for the user (including other devices).
- Refresh endpoint reads `dto.refreshToken` from body, not the HttpOnly cookie it sets.
- MFA challenges, password-reset tokens, and email-verification tokens are in-memory `Map`s —
  lost on restart, incompatible with multi-replica deployment.
- Rate limiting module (`ThrottlerModule`) is registered but **no `ThrottlerGuard` is applied**
  anywhere (no `APP_GUARD`, no `@UseGuards(ThrottlerGuard)`), so limits are not enforced.

### 3.5 Messaging/event reliability
- Events are fire-and-forget (`eventService.publishTicketCreated(...).catch(...)`). No outbox
  table, no idempotency keys/consumer dedupe, no retry/DLQ configuration visible in the inspected
  path.

### 3.6 AI architecture gaps
- No vector store / embeddings index / RAG pipeline. Chatbot calls NestJS KB list endpoint over
  HTTP with a tenantId query parameter and returns summary text; no semantic retrieval.
- No authentication between NestJS and FastAPI, and none on FastAPI itself; `/api/v1/ai/train`
  and `/evaluate` are public; CORS is `*` with credentials.
- Training uses synthetic data (`training_service.py`: "In production, this would pull real
  historical tickets... For the MVP, we generate realistic synthetic data") and is limited to
  `TENANTS = ["tenant-1", "tenant-2"]`. Real tenants get untrained fallback models.
- `CHANGELOG.md` claims a "real data training pipeline", drift detection, and bias audit files
  that do not exist in `apps/ai` (no `real_data_training.py`, `drift_detection.py`, `bias_audit.py`).

### 3.7 Deployment topology issues
- docker-compose is dev-only but is the only Compose file; production lacks a separate compose.
- Container images have build/run defects (AI Dockerfile grammar/copy/PATH, web Node 18 vs
  Vite 8, nginx stripping `/api/`, API healthcheck missing `/api/v1` prefix).
- k8s uses literal placeholder tag `sha-{{GIT_SHA}}`, registry `ghcr.io/itsm-platform/...` while
  workflows push `ghcr.io/${{ github.repository_owner }}/...`, staging overlay does not change
  namespace yet workflow targets `itsm-staging`, and secretGenerator literals contain unexpanded
  `${DATABASE_URL}` placeholders (kustomize does not expand env vars).
- Probes/Dockerfile healthchecks call `/health/live` and `/health/ready`, but the API sets global
  prefix `api/v1` in `main.ts:66`, so actual routes are `/api/v1/health/*`.

## 4. Recommended target architecture (keep, don't rewrite)

Retain the stack. Add/repair:
1. Single `JwtStrategy` request contract + cookie/bearer decision (recommend HttpOnly cookie +
   cookie-parser + CSRF token, or explicit bearer; not both half-wired).
2. Request-scoped tenant context (`AsyncLocalStorage` + TypeORM query runner hook or per-request
   transaction setting `SET LOCAL app.current_tenant_id`) and forced PostgreSQL RLS on all
   tenant-owned tables, tested with the non-owner runtime role.
3. Single validated config module (one env naming scheme; `.env.<env>` support; no empty secrets;
   Joi/Zod schema covering all used vars).
4. Proper TypeORM `data-source.ts` used by app, CLI migrations, and seed.
5. Transactional outbox + idempotent workers for events and SLA jobs.
6. AI service with internal auth (mTLS/service token), tenant-scoped retrieval, real model
   provider abstraction, evaluation datasets + persisted reports, prompt-injection controls.
7. Separate prod Compose/K8s manifests with pinned image digests, proper probes, secrets from
   secret manager, backup/restore procedures, and CI-gated CD.

## 5. Architecture score: **4 / 10**
Good bones and documentation; but the cross-cutting runtime contracts (auth context, tenancy,
config, bootstrap) are broken and would require rework before any module can be trusted.
