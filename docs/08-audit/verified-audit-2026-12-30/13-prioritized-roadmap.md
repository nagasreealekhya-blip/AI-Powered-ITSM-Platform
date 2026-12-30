# 13 — Prioritized Remediation Roadmap

Do **not** rewrite the system. Fix cross-cutting correctness and security first, then make the
delivery pipeline trustworthy, then close feature gaps. Each wave lists defect IDs from
`03-defect-register.md` and exits only with the required evidence executed (not claimed).

## W0 — Stop-the-line correctness blockers
**Goal:** make the existing app build, start, authenticate, and isolate tenants.

| Item | Defects | Actions |
|---|---|---|
| Auth request contract | DEF-001, DEF-002 | Return full `tenantId`/`permissions`/roles from `JwtStrategy` in one typed shape; choose cookie or bearer (recommend HttpOnly cookie + cookie-parser + refresh cookie + CSRF) and align frontend, refresh, logout; sync role shape used by services |
| Tenant-scoped queries | DEF-003 | Add `tenantId` predicate + post-load assertion to every `findOne`/`update`/comment/attachment and cross-entity FK validation; scan all modules, not only incidents |
| Config + bootstrap | DEF-005 | One env schema/names across `.env.example`, config, validation, compose, CI, seed; load `.env.<env>`; fail-fast validation with tests |
| Data source & migrations | DEF-006 | Add `database/data-source.ts`, wire `migration:run/revert` with `-d`, share with app/seed; fix duplicate `DROP TABLE kb_articles`; prove up/down/up on fresh Postgres |
| Web build | DEF-017 | Fix 5 TS errors; run `tsc --noEmit && vite build` locally and in CI |
| Containers & proxy | DEF-007 | Fix AI Dockerfile (`--gecos`, copy layout, PATH/user), web Node 20 + nginx user, API healthcheck `/api/v1/health/*`, nginx preserve `/api/`, add root `.dockerignore`; build all images |
| CI/CD correctness | DEF-008 | Gate CD on CI; independent metadata/tags per image; fix staging namespace; remove `--fix`; push images before Trivy or scan loaded images; pin actions; add kubectl setup; real smoke deps |
| AI exposure | DEF-009 | Service auth between API/AI (secret/HMAC/mTLS), protect `/train` and `/evaluate`, restrict CORS, stop trusting body tenantId for cross-tenant access, default `AI_TRAIN_ON_STARTUP=false` prod |

**Exit criteria:** clean checkout → lint/typecheck/build/unit tests pass; `docker compose up` API
healthy; browser login → `/me` → list incidents works; cross-tenant IDOR tests fail-closed;
`migration:run`/revert pass in CI; AI endpoints reject unauthenticated calls.

## W1 — Security hardening
**Defects:** DEF-010, 011, 012, 013, 014, 015, 023, 024, 025.

- Dependency remediation package-by-package (no blind `--force`): reduce API production
  advisories to 0 high/critical, web dev chain fixed or documented accepted risk; enable
  Dependabot/pip-audit.
- Refresh/session correctness: compare stored token hash, per-session rotation/revocation, JTI
  token type, Redis for MFA/reset/verification with TTL/single-use, logout single device.
- Tenant-aware registration/login per product decision; remove hardcoded default tenant assumption.
- Register global `ThrottlerGuard`; stricter auth limits; enforce MFA for privileged roles.
- Real malware scanning (ClamAV) + allowlist/MIME magic validation + random keys + authorized
  downloads; rotate MinIO creds.
- Audit redaction of secrets/tokens; transactional/outbox audit with tenant context.
- CSRF for cookie auth, TLS termination config, gate Swagger non-prod, tighten CSP/CORS.
- Remove insecure defaults from compose/CI; add secret scanning; correct misleading docs
  (`audit-report.md`, security scan report, CHANGELOG/README claims).

**Exit criteria:** `npm audit --omit=dev --audit-level=high` exits 0 for API/Web; auth replay/
expiry/revocation tests pass; rate-limit 429 test passes; EICAR upload blocked/quarantined; audit
logs contain no secrets; secret scan clean.

## W2 — Database-enforced multi-tenancy & DB assurance
**Defects:** DEF-004 (full rollout), DEF-006 evidence, DEF-022 (DB parts).

- Add RLS migration for all tenant-owned tables (`ENABLE`+`FORCE`, `USING`/`WITH CHECK` policies);
  decide explicit handling for global/shared rows and child tables (tenant_id or join policy).
- Create non-owner runtime role `app_runtime` (NOSUPERUSER NOBYPASSRLS); migrations run as owner.
- Request-scoped tenant context via `AsyncLocalStorage` + query runner transaction with
  `SET LOCAL app.current_tenant_id`; propagate to workers/jobs/events.
- Migration + seed CI job (fresh DB up/down/up, seed idempotency); seed/e2e fixtures.
- Data retention/partition plan for audit/tickets/notifications.

**Exit criteria:** `pg_class` shows RLS+FORCE on all tenant tables; raw-SQL tests as runtime role
return 0 foreign rows; worker context test passes; fresh migration/seed CI job green.

## W3 — Deployment & supply-chain reliability
**Defects:** DEF-008 (CD), DEF-019, DEF-020, DEF-021 (CI/infra).

- Production compose (or Helm) with pinned digests, required secrets, healthchecks, restart
  policies, minimal host port exposure, production commands; keep dev compose labeled as dev.
- K8s: digest-based images, registry alignment, probe paths, real namespace per overlay, secrets
  via External Secrets/SealedSecrets, web build-time API config, NetworkPolicies/TLS, CronJobs.
- CD: staging/prod overlays validated; real environment approval; blue/green or documented
  rolling update + executable rollback; post-deploy migration/rollback; smoke verification.
- CI: Trivy for all built images (blocking), Snyk/pip-audit, kubeconform/kustomize, SBOM,
  E2E job with compose stack.

**Exit criteria:** staging deploy + smoke passes from workflow; production requires approval and
rollback drill succeeds; all manifests render with real digests; Trivy reports attached; CI green
with all gates blocking.

## W4 — Reliability, observability & DR
**Defects:** DEF-021, DEF-022, DEF-024 (ops).

- Transactional outbox + idempotent consumers with retry/DLQ for ticket events/SLA jobs;
  worker tenant context validated under RLS.
- Backup script/schedule + restore drill (checksum/row-count verification); document RPO/RTO;
  archive evidence.
- Add log shipper (promtail/Alloy) to Loki; verify logs with correlation IDs; test Alertmanager
  delivery to real receiver; schedule synthetic heartbeat CronJob; dashboards for auth/AI/DB.
- Load test against staging after fixes; record real k6 metrics.

**Exit criteria:** event loss simulation recovers via outbox; restore drill passes; Loki/alert/
heartbeat evidence captured; load test artifacts committed with thresholds.

## W5 — AI truth, quality & RAG
**Defects:** DEF-009 follow-through, DEF-016; MISS-13..25.

- Provider abstraction + config validation + timeouts/structured outputs/prompt-injection defenses.
- Real tenant-scoped training pipeline (or explicitly documented heuristic fallback), correct
  model registry/evaluation (fix Brier usage), persisted model versioning and metrics.
- Vector store (pgvector) semantic KB retrieval with citations/tenant isolation; chatbot grounded
  in tenant KB; disclosed fallback state in UI.
- Committed evaluation dataset + report (accuracy/F1/precision/recall/Brier/latency/cost) with
  thresholds; feedback capture; drift/bias only if actually implemented and monitored.
- Make pytest pass in CI container; add auth/tenant/injection/structured-output tests; fix
  `max_items` deprecation.

**Exit criteria:** seeded tenant gets non-fallback trained inference (or truthful fallback);
AI pytest green in CI with coverage; evaluation artifacts committed and reproducible; security
tests for AI endpoints pass.

## W6 — Frontend completion & UX
**Defects:** DEF-017 follow-through, DEF-024 (UI), DEF-018 (web scripts), MISS-38/39.

- Align frontend auth flow and error handling (preserve return URL, silent refresh, logout),
  verify role-based navigation and `/auth/me` contract.
- Global error boundary/toasts; loading/empty/error states audit per page; AI disclosure.
- Playwright E2E green for auth, ticket lifecycle, mobile; add browser axe + keyboard checks +
  Lighthouse budget; fix web `test` script/docs.

**Exit criteria:** `tsc && vite build` plus all E2E/browser a11y checks pass in CI; README web
instructions execute.

## W7 — Documentation, portfolio & continuous assurance
**Defects:** DEF-011, DEF-018, DEF-026, DEF-027, DEF-028, DEF-029; MISS-40..46.

- Retire/rewrite inflated audit report and security/load reports; reconcile CHANGELOG/README to
  verified reality and link every claim to artifact.
- Add `.gitattributes` LF, clean lint without `--fix`, resolve warnings/any types, reconcile
  duplicate test suites (`src/test` vs `test`), add coverage thresholds matching reality.
- Commit clean working tree; branch/work-package discipline; clean git history narrative.
- Add contract tests, mutation/chaos/backup tests, threat model, evidence archive; doc link check.

**Exit criteria:** no unsupported claim in docs; CI artifact index maps to each scorecard metric;
working tree clean; reviewer can reproduce audit evidence from README.

## Suggested sequence & effort (indicative, one senior full-stack + DevOps)

| Wave | Focus | Indicative effort |
|---|---|---|
| W0 | Correctness blockers | 1.5–2.5 weeks |
| W1 | Security hardening | 1.5–2 weeks |
| W2 | RLS/DB assurance | 1–1.5 weeks |
| W3 | CI/CD/K8s/prod compose | 1.5–2 weeks |
| W4 | Reliability/observability/DR | 1–1.5 weeks |
| W5 | AI/RAG/eval | 2–3 weeks |
| W6 | Frontend/UX | 1–1.5 weeks |
| W7 | Docs/continuous assurance | 0.5–1 week |

Total to credible production candidate: roughly **10–15 engineering weeks**. Do not compress by
skipping exit evidence.
