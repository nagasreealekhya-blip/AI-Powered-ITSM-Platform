# File-Level Defect, Security, Missing-Feature & Broken-Functionality Register (read-only audit)

Format: Finding ID | Severity | File/location | Root cause | Business impact | Recommended solution | Acceptance criteria | Required test evidence

---

## P0 — Release blockers

### DEF-001 | Critical | `apps/api/src/database/migrations/*.ts` (both migrations)
**Root cause:** No `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` and no `CREATE POLICY` statements. Tenant isolation enforced only in application code (`where: { tenantId }`).
**Business impact:** Cross-tenant data leakage possible via any missed filter, direct DB access, or compromised instance. Fails enterprise multi-tenant security requirement.
**Solution:** Enable + force RLS on all tenant-owned tables; add request-scoped `SET LOCAL app.current_tenant_id`; create SELECT/INSERT/UPDATE/DELETE policies; run tests as non-superuser DB role.
**Acceptance criteria:** RLS enabled on all tenant tables; cross-tenant denial tests pass; background jobs set tenant context.
**Test evidence:** Automated cross-tenant access-denial tests (write as tenant A, read/mutate as tenant B → denied).

### DEF-002 | Critical | `apps/ai/app/services/llm_service.py`, `apps/ai/app/api/v1/endpoints/chatbot.py`
**Root cause:** `LLMConfig.is_available = enabled && bool(api_key)`; `enabled` defaults to `false`. No LLM API key configured anywhere. Chatbot/KB generation degrade to rule-based fallback.
**Business impact:** AI chatbot and KB generation marketed as AI features are actually rule-based. `audit-report.md` falsely claims "Real AI integration (not mock)".
**Solution:** Decide LLM story (W3): integrate real provider with key + test, OR document as rule-based scaffold in README/scorecard.
**Acceptance criteria:** `AI_ENABLE_LLM` default consistent across `.env.example`/`docker-compose.yml`/code; LLM story documented honestly; chatbot tested with real or contract-mocked provider.
**Test evidence:** End-to-end chatbot test; evaluation results published.

### DEF-003 | Critical | `docs/08-audit/audit-report.md`
**Root cause:** Claims 10.0/10 and "Release Gate: PASSED" with independently verifiable evidence, but no tests executed, no CI shown passing, no coverage, no release artifacts.
**Business impact:** Misrepresents readiness; contradicts honest `quality-scorecard.md` (7.5/10, NOT READY).
**Solution:** Correct or remove the inflated audit report; align scorecard with verified results only.
**Acceptance criteria:** Scorecard reflects verified results, not projections.

### DEF-004 | High | `apps/api/src/modules/auth/auth.service.ts`
**Root cause:** `mfaChallenges`, `passwordResetTokens`, `emailVerificationTokens` are in-memory `Map` instances. Lost on restart; not shared across instances.
**Business impact:** MFA setup, password reset, and email verification break on restart; cannot scale beyond one API instance.
**Solution:** Move to Redis-backed stores with TTL (W1).
**Acceptance criteria:** Tokens survive restart; shared across API instances; TTL expiration enforced.
**Test evidence:** MFA/password-reset flow tested across restart; Redis-backed.

### DEF-005 | High | `apps/api/src/modules/incidents/incidents.service.ts` `update()`
**Root cause:** Loads ticket by `id` only, does not re-verify `ticket.tenantId === user.tenantId` before applying updates (relies on RBAC alone).
**Business impact:** A user could potentially update another tenant's ticket if they guess the ID and have update permission.
**Solution:** Add tenantId ownership check to update/delete/findOne paths.
**Acceptance criteria:** All mutating ticket operations verify tenantId match.
**Test evidence:** Cross-tenant update denial test.

### DEF-006 | High | `docker-compose.yml`
**Root cause:** `minio:latest` and monitoring images on `latest`; default credentials (`minioadmin`, `guest/guest`); dev commands (`start:dev`, `--reload`, Vite dev); no restart policies; hardcoded DB healthcheck credentials; `AI_ENABLE_LLM=true` without provider key.
**Business impact:** Not reproducible; insecure defaults; not suitable for production.
**Solution:** Pin versions/digests; generated secrets; separate prod compose; production commands; restart policies; env-based healthcheck; API healthchecks.
**Acceptance criteria:** `docker-compose.prod.yml` exists; no `latest` tags; no default credentials in prod.
**Test evidence:** Production Docker build succeeds; compose prod starts healthy.

---

## P1 — Production readiness

### DEF-007 | High | `apps/api/src/config/validation.ts`
**Root cause:** `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` required (min 32), but `configuration.ts` defaults them to `''`. Startup validation would fail in production unless env vars set — good, but no startup validation evidence.
**Solution:** Validate env at startup and fail fast; document required production vars.
**Acceptance criteria:** App refuses to start with missing/invalid required vars.
**Test evidence:** Startup test with missing JWT secret fails.

### DEF-008 | Medium | `apps/ai/app/main.py`
**Root cause:** `TRAIN_ON_STARTUP` defaults `true`; retrains from seeded data on every startup (slow, non-deterministic).
**Solution:** Load persisted models on startup; train on demand or via endpoint.
**Acceptance criteria:** Startup loads models without retraining; retrain endpoint available.
**Test evidence:** `/health` returns models_loaded quickly without training.

### DEF-009 | Medium | `apps/api/src/modules/incidents/incidents.service.ts` `uploadAttachment()`
**Root cause:** Virus scan called (`scanForViruses`) but implementation not verified; file type not restricted beyond size; storage path predictable (`attachments/{ticketId}/{filename}`).
**Solution:** Verify attachment service virus scan; restrict MIME types; use randomized storage paths; scan on upload.
**Acceptance criteria:** Only safe MIME types accepted; virus scan invoked; path not guessable.
**Test evidence:** Malicious file upload rejected; scan invoked.

### DEF-010 | Medium | `apps/api/src/app.module.ts`
**Root cause:** Global throttler 100/60s only; no per-endpoint or per-user limits; no abuse protection.
**Solution:** Add differentiated rate limits (auth endpoints stricter; API general).
**Acceptance criteria:** Login endpoint rate-limited lower than general API.
**Test evidence:** 429 returned after threshold on sensitive endpoint.

### DEF-011 | Medium | `apps/api/src/database/migrations/*.ts`
**Root cause:** No migration tests; `down()` for second migration duplicates `DROP TABLE kb_articles` and omits several tables (notifications preferences? actually included; but `kb_articles` dropped twice).
**Solution:** Test migrations on empty DB and upgraded DB; fix `down()` idempotency.
**Acceptance criteria:** Migration applies cleanly on empty and upgraded DB; `down()` reversible.
**Test evidence:** Migration up/down test against real PostgreSQL.

### DEF-012 | Medium | `apps/api/src/modules/auth/entities/role.entity.ts` (and migration)
**Root cause:** `roles.tenant_id` nullable; system roles shared (NULL tenant). RLS design must handle shared vs tenant-scoped roles.
**Solution:** Document and implement RLS handling for NULL tenant_id system roles.
**Acceptance criteria:** RLS policies account for system roles.
**Test evidence:** System role readable by all tenants; tenant role isolated.

---

## Missing-feature register (P1/P2)

| ID | Feature | Gap |
|----|---------|-----|
| MISS-01 | Backup/restore | No backup automation or restore test (`docs/05-devops/deployment-guide.md` documents but no evidence) |
| MISS-02 | Disaster recovery | No DR runbook or recovery drill evidence |
| MISS-03 | Container/dependency scanning results | Trivy/Snyk referenced in CI but no scan artifacts or results committed |
| MISS-04 | Release evidence | No deploy logs, smoke test results, rollback evidence archived |
| MISS-05 | Synthetic monitoring scheduled | `scripts/synthetic/heartbeat.js` present but not scheduled/verified |
| MISS-06 | Centralized logging / correlation IDs | Loki configured but structured logging + correlation IDs not verified |
| MISS-07 | Outbox pattern | Events published fire-and-forget; no durable outbox table |
| MISS-08 | Email-to-ticket | Referenced in roadmap; no implementation found |
| MISS-09 | Vendor management | Referenced in roadmap; no module found |
| MISS-10 | Release management | Referenced in roadmap; no module found |

---

## Broken-functionality register

| ID | File/location | Issue | Status |
|----|---------------|-------|--------|
| BRK-01 | `apps/api/src/test/` | Test runtime setup + DB connection problems remain (TypeScript compiles; runtime not green) | Not verified |
| BRK-02 | `apps/web/src/tests/` | 14 tests passing (historical); not re-verified in this audit | Not re-verified |
| BRK-03 | E2E (`apps/web/tests/e2e/`) | Playwright specs present; not run against live stack | Not run |
| BRK-04 | CI (`.github/workflows/ci.yml`) | Pipeline present; never shown passing; no badges/artifacts | Not verified |
| BRK-05 | `docs/08-audit/audit-report.md` | Claims 10/10 PASSED without evidence | Inflated |
