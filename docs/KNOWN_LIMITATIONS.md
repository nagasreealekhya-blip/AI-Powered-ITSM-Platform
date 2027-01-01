# Known Limitations & Future Work

ResolveIQ is a complete, runnable ITSM platform, but the following items are intentionally scoped or are
good next steps for a production/grade-10 hardening pass.

## Completion pass — 2027-01-01

The following audit findings were **closed** in the hardening/feature pass:

- **Workflow engine is executed** (conditions/actions run on incident and request/change writes), not just stored.
- **Request lifecycle is real**: submit → approve/reject → fulfil, with comments and a polymorphic approval queue for requests and changes.
- **Escalation rules execute** during the SLA scan (notifications + optional reassignment); `POST /sla/scan` triggers it on demand.
- **Knowledge versioning creates real snapshots** with a history view.
- **Webhooks are HMAC-signed** and retried with exponential backoff; events are only marked published after all endpoints accept.
- **The React UI enforces RBAC**: filtered nav, route guards, permission-aware Admin tabs and CRUD buttons.
- **AI + analytics endpoints enforce the same row scope** as the incident REST API (BOLA closed).
- **User-edit bug fixed** (password-less PATCH no longer sends an unknown `password` argument).
- **CSV formula injection neutralized**, **auth routes throttled**, and a **production secret guard** added.
- Smoke suite expanded 24 → **44 checks**; unit tests 15+3 → **24 API + 7 web**; the 11-page axe scan is back to **0 violations**.

## Platform / infrastructure

1. **Database migrations / provider switch** — a SQLite **baseline migration** is committed under
   `apps/api/prisma/migrations/20270101000000_init` and CI applies it with `prisma migrate deploy` on a fresh
   database (verified against a clean DB + seed). The zero-config local/Docker path still uses `prisma db push`,
   and the Docker entrypoint switches the provider to PostgreSQL and pushes the portable schema. A separate
   PostgreSQL migration history should be generated for a production Postgres deployment.
2. **Row-level security** — tenant isolation is enforced in the service/resource layer. Postgres RLS
   policies + a per-request tenant GUC are the recommended additional barrier (documented in `SECURITY.md`).
3. **Redis/BullMQ** — Redis is included in Compose and the app is ready for it, but background work
   (SLA scan, outbox relay) currently runs as in-process timers so the app works with zero external services.
   Move these to BullMQ workers for horizontal scaling.
4. **Email & object storage** - SMTP email delivery via nodemailer is wired behind `SMTP_*` /
   `EMAIL_NOTIFICATIONS_ENABLED` (with an in-memory JSON transport fallback when no host is set) and respects
   per-user `emailEnabled` preferences; an admin test endpoint verifies the pipeline. Attachment uploads
   enforce an extension/MIME allowlist (executables and scripts are rejected) and download with
   `Content-Disposition: attachment` + `nosniff`. S3/MinIO attachment storage is not wired; attachments use
   local disk.
5. **Rate-limit tuning** — `helmet()` security headers, a global `@nestjs/throttler` limit
   (300 req/min/IP, with `trust proxy` enabled) and a stricter 12 req/min policy on `/auth/*` are active.
   Add Redis-backed **distributed** limits when running multiple API instances (current limits are per-process).
6. **MFA hardening** - TOTP enrollment, login challenge and disable are implemented (RFC 6238, no external
   dependency) with a Profile UI, **AES-256-GCM encrypted secrets at rest** and **10 single-use recovery
   codes** (SHA-256 hashed). Remaining hardening: WebAuthn/passkeys and a KMS-backed encryption key.

## AI

7. **Retrieval is lexical (BM25-lite)** — works on SQLite with no extensions. Semantic vector search via
   **pgvector + embeddings** is the planned upgrade; the schema's JSON/vector-friendly layout and the
   `AiInteraction` data make this straightforward.
8. **LLM latency** — local Ollama models can be slow on CPU; the platform always returns a deterministic
   local result on timeout/failure. Tune `OLLAMA_MODEL` (e.g. a smaller model) or the timeout.
9. **AI evaluation** — endpoint/shape smoke tests exist; a labeled golden-set with accuracy,
   Recall@K/MRR and hallucination checks should gate prompt/model changes.

## Frontend / UX

10. **Bundle size** — route-level `React.lazy` code-splitting is implemented: the main chunk is ~470 KB
    (~150 KB gzip), while Recharts (~400 KB) and React Flow (~140 KB) load only on the pages that use them.
    Optional next steps are finer manual chunks and Brotli compression at the edge.
11. **Internationalization** — UI copy is English; structure is ready for an i18n library.
12. **Offline/PWA** — not implemented; the app requires the API.
13. **Rich-text editing** — knowledge content uses Markdown with a textarea + preview renderer rather than a WYSIWYG editor.

## Testing / DevOps

14. **Unit coverage** — 85 API tests across 16 Jest suites (SLA math/policies/breaches/escalations, AI engine,
    pagination, domain rules, workflow engine, webhook signing, incident access scope, incidents service, request
    lifecycle, resource authorization/query builder/soft delete, analytics dashboard/CSV/reports, users service,
    TOTP, MFA crypto, SMTP email delivery) and 7 web tests (Vitest: utils + permission/nav filtering) pass in CI;
    further service-level specs (auth flows, notifications/outbox relay, AI orchestration) are the next step
    toward the documented 70–80% target.
15. **Load testing** — `scripts/load-test.mjs` provides a zero-dependency concurrent benchmark and the baseline
    is published in `docs/PERFORMANCE.md`. Results are from a single dev machine on SQLite; capacity planning
    against PostgreSQL/Redis on production-like hardware (or a distributed k6/Artillery run) is still needed.
16. **Kubernetes manifests / Grafana dashboards** — not included in this rebuilt version; Docker Compose +
    Nginx + health checks + structured logs are provided.
17. **Accessibility** - automated axe-core scans report 0 WCAG 2.1 A/AA violations across 11 desktop pages
    (including the notification-badge accessible-name and muted-text contrast fixes from the hardening pass).
    CI gates 6 desktop routes plus 4 mobile-viewport scans (390×844). Manual screen-reader testing and
    keyboard-only end-to-end flows are still recommended before claiming full WCAG conformance.

## Notes on the legacy audit documents

`EXISTING_FEATURE_AUDIT.md`, `IMPLEMENTATION_GAP_ANALYSIS.md` and `TECHNICAL_DEBT.md` describe an earlier,
much larger intended system (Postgres RLS, RabbitMQ, Keycloak, MinIO, etc.) whose code was not present in
this folder when the rebuild started. They are retained as historical planning input; the current source,
README and the other docs describe what is actually implemented and verified.
