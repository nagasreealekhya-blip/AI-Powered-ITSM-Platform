# Architecture Assessment (read-only audit)

## Overall

The architecture is sound and should be **kept, not rewritten**. It is a modular monolith (NestJS) with an isolated AI microservice (FastAPI), which is appropriate for the scale and avoids unnecessary microservice complexity.

**Verdict:** Good foundation. Do not rewrite. Investment should go into making existing capabilities secure, tested, and deployable.

## Architecture diagram (as implemented)

```
React (Vite) frontend
        |
   HTTP/JSON (VITE_API_URL)
        |
NestJS API (port 3000)  <---->  PostgreSQL 15
        |                         ^
        |                         |
      Redis                      |
        |                         |
      RabbitMQ                   |
        |                         |
   HTTP (AI_SERVICE_URL)         |
        |                         |
FastAPI AI service (port 8000)   |
        |                         |
   sentence-transformers + sklearn (local models)
        |
   Optional OpenAI-compatible LLM (AI_ENABLE_LLM + API key)

Observability: Prometheus + Grafana + Loki + Jaeger (OTel tracing)
Storage: MinIO (S3-compatible) for attachments
```

## Strengths

- Modular monolith with clear bounded contexts: auth, incidents, SLA, problems, changes, catalog, KB, analytics, notifications, events.
- Separation of concerns: controllers / services / repositories / DTOs / entities / guards.
- TypeORM with UUID primary keys, `tenant_id` on every tenant-owned table, soft deletes (`deleted_at`), migration-based schema.
- AI service isolated with its own Dockerfile, model registry, training, and evaluation.
- Refresh-token rotation + session revocation on password change (auth service).
- Circuit breaker + graceful fallback for AI client (ai-client.service.ts).
- Audit interceptor writes to `audit_logs` table on mutations.
- Health check controller (Terminus) present.
- ThrottlerModule rate limiting (100 req / 60s globally).
- JWT + MFA (TOTP) scaffolding present.
- Multi-stage, non-root Dockerfiles (claimed; not verified by build).

## Weaknesses / gaps

1. **No database-level tenant isolation.** Every tenant-owned table has a `tenant_id` column, but there are **no `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` statements and no RLS policies** in either migration. Isolation is enforced only in application code (TypeORM `where: { tenantId }`), which is bypassable if any service or query omits the filter.

2. **No request-scoped database tenant context.** There is no middleware that sets a PostgreSQL session variable (e.g., `SET LOCAL app.current_tenant_id = ...`) that RLS policies could reference.

3. **In-memory security state.** `mfaChallenges`, `passwordResetTokens`, and `emailVerificationTokens` are `Map` instances in `auth.service.ts`. They are lost on restart and not shared across API instances — not production-safe.

4. **Global rate limit only.** Throttler is configured globally (100/60s) with no per-endpoint or per-user differentiated limits, and no abuse protection beyond that.

5. **AI service CORS allows `*` when `CORS_ORIGINS` unset** (`allow_origins=os.getenv("CORS_ORIGINS", "*").split(",")`).

6. **No outbox pattern.** Events are published via RabbitMQ after transaction commit but there is no durable outbox table; if RabbitMQ is down, events are lost (fire-and-forget `.catch` logging only).

7. **AI startup training.** `TRAIN_ON_STARTUP` defaults to `true` and calls `seed_and_train` on every startup, which trains models from seeded data rather than loading persisted models — slow startup and non-deterministic.

8. **No separate dev/prod compose.** One compose file serves both, using dev commands (`start:dev`, `--reload`, Vite dev server) and volume mounts.

## ADRs

11 ADRs present (`ADR-000` through `ADR-010`) covering multi-tenancy, AI models, search, deployment, frontend, authentication, AI communication, ORM, database selection. All marked Accepted. They are documentation artifacts; no evidence they were reviewed or that decisions are enforced in code.

## Recommendation

Keep the architecture. Address the RLS gap (W1), request-scoped tenant context (W1), outbox pattern (W2), and dev/prod environment separation (W6/W7). No rewrite.
