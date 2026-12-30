# ResolveIQ — Technical Debt Report

**Date**: 2026-12-30
**Auditor**: OpenCode AI Engineering Agent

---

## 1. Code Debt

| # | Debt Item | Location | Impact | Remediation |
|---|-----------|----------|--------|-------------|
| 1 | In-memory MFA challenge store | `apps/api/src/modules/auth/auth.service.ts` (line 53) | **Medium** — Challenges stored in server memory, lost on restart, not shared across instances. Production should use Redis with TTL. | Replace `mfaChallenges` Map with Redis-backed storage. Add Redis connection in AuthService. Migration plan: 2 sprints. |
| 2 | AI service circuit breaker thresholds hardcoded | `apps/api/src/modules/ai-client/ai-client.service.ts` (lines 43-45) | **Low** — `CIRCUIT_THRESHOLD=5`, `CIRCUIT_RESET_MS=5min`, `REQUEST_TIMEOUT_MS=3s` cannot be changed without code redeploy. | Move to `configuration.ts` AI section (`ai.circuitBreakThreshold`, `ai.circuitResetMs`, `ai.requestTimeout`). Add env vars. |
| 3 | MinIO credentials empty by default | `apps/api/src/config/configuration.ts` (lines 29-30) | **Medium** — `MINIO_ACCESS_KEY` and `MINIO_SECRET_KEY` default to `''`. Attachments will fail without valid credentials. | Document required MinIO setup. Add to `.env.example` with placeholders. Add startup validation. |
| 4 | Dependency overrides without verification | `package.json` (lines 22-34) | **Low** — 13 dependencies overridden for compatibility. Some may no longer be needed or may mask vulnerabilities. | Run `npm audit` and verify each override is still necessary. Remove obsolete overrides. |
| 5 | `fs` and `require` usage in service files | Multiple modules | **Low** — `require('fs')` in `incidents.service.ts` line 462, `require('crypto')` in `auth.service.ts`. Not ideal in Node/Esm context. | Replace with native fs/promises imports where possible. Ensure build compatibility. |
| 6 | Outbox publisher not running as persistent service | `apps/api/src/events/services/outbox.service.ts` | **High** — Outbox events accumulate if no consumer runs. Data loss risk if RabbitMQ unavailable. | Ensure RabbitMQ consumer is started as part of docker-compose. Add health check. Consider making publisher a background process with restart policy. |
| 7 | No graceful shutdown handling | `apps/api/src/main.ts` | **Medium** — Process signals (SIGTERM, SIGINT) not handled. In-flight requests may be interrupted. | Add signal handlers in main.ts to complete current requests before exit. |
| 8 | Hardcoded file size limit (25MB) | `apps/api/src/modules/incidents/incidents.service.ts` (line 454) | **Low** — Max attachment size hardcoded. | Move to configuration environment variable (`MAX_ATTACHMENT_SIZE_MB`). |
| 9 | Inline SQL-like string queries in migrations | All 6 migration files | **Low** — Raw SQL strings in TypeScript. Hard to maintain, error-prone. | Consider using TypeORM's `query()` less frequently, or create a DSL. Document migration patterns. |
| 10 | TODO/FIXME comments scattered | Various files | **Low** — Minor code quality items. | Schedule cleanup sprint. |

---

## 2. Architecture Debt

| # | Debt Item | Location | Impact | Remediation |
|---|-----------|----------|--------|-------------|
| 1 | AI provider lock-in to FastAPI microservice | `apps/api/src/modules/ai-client/` | **High** — All AI triage goes to external service at `http://localhost:8000`. No local fallback, no provider switching. | **Priority fix**: Implement AI provider interface with: <br>• Local Ollama support <br>• OpenAI/Anthropic adapters <br>• Fallback chain <br>• Provider health checks <br>Estimate: 3-5 sprints. |
| 2 | Row-Level Security depends on API setting `app.current_tenant_id` | Database + API | **High** — If API forgets to set tenant context, data leakage across tenants. | Add middleware guard that throws if `app.current_tenant_id` not set. Add CI test that validates RLS policies block cross-tenant access. |
| 3 | Tenant isolation partially in-code, partially in DB | RLS migration + code | **Medium** — Some tables have `tenant_id`, some don't. Inconsistent application of isolation. | Audit all tables for `tenant_id` column. Add migration script to add missing columns. Enforce in code review. |
| 4 | Mixed authentication strategies (local + MFA + JWT family) | `apps/api/src/modules/auth/` | **Medium** — Login flow has 3 paths: normal JWT, MFA challenge, password reset. Complexity increases bug surface. | Document the three paths clearly. Add integration tests for each. Consider simplifying flow. |
| 5 | Outbox pattern not yet validated at scale | `apps/api/src/events/` | **Medium** — Pattern exists but never tested with actual RabbitMQ outage. Event loss scenario unproven. | Write integration test: simulate RabbitMQ downtime, verify outbox accumulates and delivers after recovery. |
| 6 | No API versioning strategy | `apps/api/` | **Low** — All endpoints at `/api/v1/incidents` etc. No explicit versioning. | Add API version prefix (`/api/v1/`, `/api/v2/`) for future-breaking changes. |
| 7 | Configuration sprawl across multiple .env files | `configuration.ts` + `.env*` | **Low** — 4 env file candidates in `loadEnvFiles()`. Priority order could cause surprises. | Document which env vars take precedence. Consolidate to 2 files max (`.env.prod`, `.env.dev`). |
| 8 | Mixed ESM/CommonJS in NestJS project | `.eslintrc.cjs` → `.eslintrc.js` → override config | **Medium** — `.eslintrc.js` renamed to `.eslintrc.cjs` for ESM compatibility (migration 1735300000000). Some overrides in package.json target ESM issues. | Verify all imports are consistent. Run build to confirm no conflicts. |
| 9 | Database backups not verified restorable | `docker-compose.prod.yml` + migration 9e578c4 | **High** — Backup script exists but restore procedure not tested. | Test restore procedure in staging. Add backup verification to CI. |
| 10 | No API documentation generation | ❌ Swagger/OpenAPI not configured | **Medium** — No machine-readable API docs. Onboard new developers slower. | Add `@nestjs/swagger` module. Generate OpenAPI spec. Publish to /api-docs. |

---

## 3. Database Debt

| # | Debt Item | Location | Impact | Remediation |
|---|-----------|----------|--------|-------------|
| 1 | `ai_vector` column in `ticket_categories` not used | `1735297000000-ITSMDomainSchema.ts` (line 15) | **Medium** — Column exists for future vector embeddings but no implementation. | Decide: remove column OR implement RAG with pgvector. If implementing: add pgvector extension, embedding model, similarity search queries. |
| 2 | No `pgvector` extension verified installed | Database | **Low** — RLS migration references pgcrypto but not pgvector. | Add `CREATE EXTENSION IF NOT EXISTS pgvector;` to migration if implementing vector search. |
| 3 | Dashboard metrics denormalized, potential staleness | `1735297000000-ITSMDomainSchema.ts` (lines 349-368) | **Low** — `dashboard_metrics` table pre-computed at end of day. May be stale if queries run mid-day. | Consider real-time metrics queries instead of denormalized cache, or add refresh job. |
| 4 | `sla_breaches` may grow unbounded | `1735297000000-ITSMDomainSchema.ts` (lines 132-144) | **Medium** — No partition or archival policy. Breaches table grows indefinitely. | Add monthly partitioning or archival job to move old breaches to historical table. |
| 5 | `custom_reports` filters JSONB unbounded growth | `1735297000000-ITSMDomainSchema.ts` (lines 393-411) | **Low** — Filters stored as JSONB no size limit. | Add check constraint on `char_length(filters) < 10000`. Document expected filter schema. |
| 6 | No audit retention policy | `1735296000000-InitialSchema.ts` (lines 112-126) | **Medium** — `audit_logs` grows indefinitely. | Add retention policy: auto-delete rows older than 24 months. Add partition by created_at. |
| 7 | `webhook_deliveries` no delivery retry backoff | `1735297000000-ITSMDomainSchema.ts` (lines 471-483) | **Low** — `retry_count` incremented but no exponential backoff logic. | Implement backoff in publisher: wait `2^retry_count` minutes before retry. |
| 8 | `session` table may store large `refresh_token_hash` | `1735296000000-InitialSchema.ts` (line 103) | **Low** — `VARCHAR(500)` for hash. SHA-256 is 64 chars, OK. | No action needed. Hash length is adequate. |
| 9 | `tenants.plan` enum not enforced | `1735296000000-InitialSchema.ts` (line 16) | **Low** — `plan VARCHAR(50)` no check constraint. | Add CHECK constraint: `CHECK (plan IN ('standard', 'professional', 'enterprise'))`. |
| 10 | No index on `kb_articles.ai_vector` (planned) | ❌ Not indexed | **Medium** — If RAG implemented, need IVFFlat or HNSW index. | Plan index creation after vector embeddings are populated. |

---

## 4. Security Debt

| # | Debt Item | Location | Impact | Remediation |
|---|-----------|----------|--------|-------------|
| 1 | JWT secrets in plain .env files | `apps/api/.env.example`, `.env.development` | **High** — `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` default to empty strings. Commit to repo would be critical breach. | **Immediate**: Move secrets to Windows Secret Manager or HashiCorp Vault. <br>Add `.env.example` with placeholder `__PLACEHOLDER__`. <br>Add CI gate that fails if secrets are empty. |
| 2 | No secret management integration | Entire project | **High** — No Vault/Azure Key Vault integration. Secrets loaded from .env only. | Integrate with Azure Key Vault or HashiCorp Vault via sidecar. |
| 3 | In-memory MFA challenges (no TTL persistence) | `auth.service.ts` line 53 | **Medium** — Lost on restart. Not shared across instances. | Replace with Redis-backed store with TTL (already noted in technical debt #1). |
| 4 | Email service may expose user existence | `auth.service.ts` (lines 379-409) | **Low** — `requestPasswordReset()` returns same message for existent/non-existent email. (OK per OWASP). | No action needed — this is the recommended OWASP approach. |
| 5 | CORS origins from env without validation | `configuration.ts` (line 12) | **Low** — `corsOrigins` from env, could be set to `*` in production. | Add validation that corsOrigins is not `*` in production mode. |
| 6 | No rate limiting on authentication endpoints | ⚠️ Configured via nest/throttler but verify | **Medium** — `nest/throttler` configured but need to verify limits on /login, /register. | Verify `app.module.ts` throttle settings. Document defaults. |
| 7 | XSS prevention partially verified | Frontend + NestJS | **Low** — React escaping + NestJS pipes. No formal CSP header configured. | Add Helmet.js for NestJS. Add Content-Security-Policy headers. |
| 8 | SQL injection via TypeORM (parameterized queries) | ✅ Used everywhere | **High** — TypeORM parameterized queries prevent SQLi. | No action needed. |
| 9 | No input size validation on file uploads | `incidents.service.ts` line 454 | **Low** — 25MB limit hardcoded. | Move to env var. Add MIME type validation. |
| 10 | No CSP or security headers in NestJS | `main.ts` | **Medium** | Add `@nestjs/helmet` module. Configure recommended headers. |

---

## 5. Testing Debt

| # | Debt Item | Location | Impact | Remediation |
|---|-----------|----------|--------|-------------|
| 1 | No AI evaluation tests | ❌ Not exist | **High** — No validation of AI triage correctness, confidence, fallback behavior. | Write Jest tests for `AiClientService`: <br>• Circuit breaker opens after 5 failures <br>• Fallback returns on timeout <br>• Confidence thresholds respected <br>• Model version in response |
| 2 | No tenant isolation E2E tests | ❌ Not exist | **High** — No test verifies RLS policies block cross-tenant access. | Write Playwright test: login as user A, create ticket, login as user B, verify ticket not visible. |
| 3 | Limited Playwright E2E coverage | `apps/web/playwright.config.ts` | **Medium** — Only critical workflows tested. | Expand to cover: onboarding, incident full lifecycle, change approval, SLA breach. |
| 4 | No performance/load tests | ❌ Not exist | **Medium** — Cannot verify system behavior under load. | Write load test with Artillerio or k6: 100 concurrent users, measure response times. |
| 5 | Security unit tests not separate | `apps/api/test/` | **Low** | Extract security tests into separate test suite. Run as part of CI. |
| 6 | Test data not isolated per test | `apps/api/test/` | **Medium** | Use TestDataBuilder pattern. Transaction per test with rollback. |
| 7 | Mock AI service not consistent | `ai-client.service.ts` | **Medium** | Create mock AiClientService for tests. Ensure circuit breaker tests cover open/half-open/closed states. |
| 8 | No accessibility tests | ❌ Not exist | **Low** | Add axe-playwright tests for critical pages. |
| 9 | Unit test coverage not tracked | ❌ No coverage threshold | **Low** | Add Jest coverage thresholds in jest.config.ts. Target 80% minimum. |
| 10 | Outbox publisher not tested | ❌ Not exist | **High** | Write integration test: create ticket, verify outbox event in DB, simulate publisher delivery to RabbitMQ. |

---

## 6. Documentation Debt

| # | Debt Item | Location | Impact | Remediation |
|---|-----------|----------|--------|-------------|
| 1 | Master engineering prompt not yet applied | `docs/` | **High** — This audit is first application of master prompt. | Apply master prompt roadmap. Create all docs specified. |
| 2 | No API OpenAPI/Swagger documentation | ❌ Not exist | **Medium** | Add @nestjs/swagger. Generate spec. |
| 3 | User guide not written | ❌ Not exist | **High** | Create user guide for all 12 modules. |
| 4 | Admin guide not written | ❌ Not exist | **High** | Create admin guide for RBAC, SLA config, workflows. |
| 5 | Development progress tracking | ❌ Not exist | **Medium** | Create `docs/DEVELOPMENT_PROGRESS.md` following master prompt. |
| 6 | Release checklist not documented | ❌ Not exist | **High** | Create `docs/RELEASE_CHECKLIST.md` with all pre-deploy steps. |
| 7 | Known limitations not documented | ❌ Not exist | **Medium** | Create `docs/KNOWN_LIMITATIONS.md`. |
| 8 | Database design documentation | ⚠️ Partial (migrations) | **Medium** | Create `docs/DATABASE_DESIGN.md` from ER diagram. |
| 9 | AI architecture documentation | ❌ Not exist | **High** | Create `docs/AI_ARCHITECTURE.md` detailing provider independence plan. |
| 10 | Security documentation | ⚠️ Audit report exists | **High** | Create `docs/SECURITY.md` with threat model, vulnerability register. |

---

## 7. Infrastructure Debt

| # | Debt Item | Location | Impact | Remediation |
|---|-----------|----------|--------|-------------|
| 1 | Docker-compose not production-ready for secrets | `docker-compose.yml` | **High** — No secret propagation to containers. | Use Docker Swarm secrets or K8s Secrets. Add env var injection pattern. |
| 2 | No health checks for microservices | `docker-compose.yml` | **Medium** | Add `healthcheck` to each service. |
| 3 | K8s manifests exist but may not be current | `infra/k8s/` | **Medium** | Verify k8s manifests match docker-compose. Update image tags. |
| 4 | Grafana monitoring exists but dashboards untested | `grafana/` | **Low** | Import dashboards. Verify alerts. |
| 5 | No centralized log aggregation | ❌ Not exist | **Medium** | Add ELK or Loki stack. Structured logging (won in incidents.service). |
| 6 | No centralized tracing | ❌ Not exist | **Medium** | Add OpenTelemetry instrumentation. |
| 7 | Backup script exists but restore untested | migration 9e578c4 | **High** | Test restore in staging weekly. |
| 8 | Container image registry not configured | `docker-compose.prod.yml` | **Medium** | Configure registry. Add image push/pull policies. |
| 9 | No canary deployment strategy | ❌ Not exist | **Low** | Plan blue-green or canary deployments. |
| 10 | Environment-specific config not separated | `.env.development` + `.env.example` | **Low** | Add `.env.production` with distinct values. |

---

## 8. Process Debt

| # | Debt Item | Impact | Remediation |
|---|-----------|--------|-------------|
| 1 | No branch protection rules defined | **Medium** | Add GitHub branch protection: require reviews, status checks, restrict pushes. |
| 2 | No PR template or issue template | **Low** | Add templates for bug reports, features, hotfixes. |
| 3 | Commit message convention not enforced | **Low** | Enforce conventional commit format in CI. |
| 4 | No codeowners for critical modules | **Medium** | Add CODEOWNERS for AI, auth, RLS, database modules. |
| 5 | No defined Definition of Done | **High** | Document DoD: unit tests pass, integration tests pass, code review, security check, documentation updated. |
| 6 | No sprint planning artifacts visible | **Medium** | Add sprint board in GitHub Projects. |
| 7 | Dependency updates not automated | **Medium** | Configure Dependabot for automated PRs. |
| 8 | No changelog generation process | **Medium** | Add conventional-changelog and npm script. |
| 9 | Manual deployment steps documented | **Low** | Automate deployment via CI/CD pipeline. |
| 10 | No post-incident review process for production incidents | **Medium** | Create incident post-mortem template and process. |

---

## 9. Summary Priorities

### Critical (address in first 2 sprints)
1. **AI provider independence** - Add Ollama/local model fallback. Current system depends entirely on external FastAPI service.
2. **Secret management** - Move JWT secrets and MinIO credentials out of .env files into secret manager.
3. **AI evaluation tests** - Write test suite for AiClientService circuit breaker and fallback behavior.
4. **Tenant isolation E2E tests** - Verify RLS policies block cross-tenant access.
5. **Secret removal from repo** - git-crypt, Vault, or Azure Key Vault integration.

### High (address in 4-6 sprints)
6. **RAG/vector search implementation** - Decide on `ai_vector` column usage + pgvector + embedding model.
7. **Outbox publisher reliability** - Ensure consumer runs, add integration tests.
8. **Technical debt cleanup** - Remove obsolete dependency overrides, fix ESM/CJS issues.
9. **Documentation** - Write all docs specified in master prompt (API, user, admin, AI architecture, security).

### Medium (address in 7-12 sprints)
10. **Performance optimization** - Add load tests, query optimization, caching strategy.
11. **Accessibility improvements** - WCAG audit, axe-playwright tests.
12. **Infrastructure hardening** - Health checks, centralized logging, tracing, backup verification.
13. **Process improvements** - Branch protection, CODEOWNERS, Definition of Done, Dependabot.

---

## 10. Remediation Roadmap (High-Level)

```
Sprint 1-2: Critical
  • Move secrets to Vault/Azure Key Vault
  • Write AI client unit tests (circuit breaker, fallback)
  • Write tenant isolation E2E tests (RLS validation)
  • Begin AI provider interface design (Ollama support)

Sprint 3-4: High
  • Implement RAG with pgvector + knowledge base
  • Add OpenAI/Anthropic adapter to AI provider
  • Write outbox publisher integration tests
  • Clean up dependency overrides

Sprint 5-6: High
  • Complete all documentation (API, user, admin, AI, security)
  • Add OpenAPI/Swagger generation
  • Implement backup restore verification

Sprint 7-12: Medium
  • Performance load testing
  • Accessibility (WCAG) audit and fixes
  • Infrastructure: logging, tracing, health checks
  • Process: branch protection, CODEOWNERS, Dependabot
```

---

## 11. Remediation Cost Estimate

| Category | Estimated Effort | Risk if Not Fixed |
|----------|-----------------|-------------------|
| AI provider independence | 4-6 weeks (2 developers) | System unusable if external AI service down; no local fallback |
| Secret management | 1-2 weeks | Credential exposure if repo compromised |
| AI evaluation tests | 1 week | Inability to detect AI regressions |
| Tenant isolation tests | 1 week | Undetected data leakage between tenants |
| RAG/vector search | 3-4 weeks | Knowledge base search limited to keyword matching |
| Documentation | 2-3 weeks | New developer onboarding slower; compliance gaps |
| **Total** | **~12-16 weeks** | **Progressive risk accumulation** |

---