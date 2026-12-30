# 14 — Honest Eight-Category Quality Scorecard

**Date:** 2026-12-30
**Rubric:** Verified production-readiness. A category scores high only when the capability is
implemented **and** has executed evidence. Broken core paths, absent controls, and unverified
claims cap scores regardless of scaffolding or documentation volume.

**Overall verified score: 2.5 / 10 — NOT PRODUCTION-READY (release gate FAILED).**

> Relationship to prior artifacts: `docs/08-audit/quality-scorecard.md` reports 7.5/10 NOT READY;
> `docs/08-audit/audit-report.md` claims 10.0/10 PASSED. The 7.5 reflects feature scaffolding and
> intent; the 10.0 is contradicted by executed evidence. Under a verified-evidence rubric the
> score is 2.5/10.

## Category scores

| # | Category | Score | What was verified (positive) | What fails / is unverified |
|---|---|---|---|---|
| 1 | Architecture & Code Organization | **4 / 10** | Sensible modular monolith; clear modules/controllers/services/repositories/DTOs; real schema with ~30 tables; FastAPI AI service isolated; 502 tracked files, docs breadth | Cross-cutting contracts broken (request user, tenant context, config/env, data source); architecture docs describe features not implemented; no outbox/tenant context for workers |
| 2 | Security & Authentication | **2 / 10** | JWT guards/strategies, permission guard, audit interceptor, MFA scaffolding, bcrypt/hash session table, Helmet/CORS/rate-limit config, validation pipe present; API tsc passes | Cookie/bearer mismatch breaks browser auth; JWT drops tenantId/permissions; role shape mismatch; refresh doesn't verify stored hash; in-memory MFA/reset; no throttler guard applied; hardcoded tenant; no CSRF; audit logs secrets; AI service unauthenticated/CORS *; virus scan stub; insecure defaults; 14 high prod npm advisories |
| 3 | Database, Migrations & Multi-Tenancy | **2 / 10** | Two substantial migrations with tenant_id columns, FKs, indexes; seed script; 492 tenantId references in code | Zero RLS/policies; no tenant DB context; runtime role owner/superuser; IDOR in findOne/update/comment/attachment; migration CLI broken (no `-d`/data-source); duplicate drop in down(); no verified migration run; no backup/restore |
| 4 | Core Product Functionality (API, Web, Events, Files, SLA) | **3 / 10** | 260 backend unit tests + 24 frontend unit tests pass; API type-check passes; broad domain modules (incidents, problems, changes, catalog, KB, SLA, notifications, analytics, attach, AI client); React pages/components exist; queue/minio clients present | End-to-end auth/session broken → all protected flows unusable; cross-tenant IDOR; web build fails 5 TS errors; nginx strips `/api`; container builds broken; compose API won't start (env contract); events fire-and-forget; attachments scan stub; integration/E2E/notifications/MinIO/SLA flows never verified |
| 5 | AI / ML & RAG | **2 / 10** | FastAPI endpoints for triage/chatbot/KB/prediction/anomaly; sentence-transformers + calibrated sklearn approach; optional OpenAI-compatible client; Pydantic schemas; tests written | LLM disabled by default/no key in compose; keyword fallback only; synthetic training for tenant-1/tenant-2; `get_or_train` does not train on demand; no vector store/RAG; no persisted evaluation metrics; suspected Brier misuse; unauthenticated public admin endpoints; prompt-injection unaddressed; AI pytest not runnable (missing deps) |
| 6 | Testing & Code Quality | **3 / 10** | Backend unit 28 suites/260 tests PASS; frontend 6 files/24 tests PASS; API `tsc --noEmit` PASS; test suites exist for integration (17 files) and E2E (3 specs) | Web tsc FAIL 5 errors; AI pytest collection FAIL (6 files, missing deps); integration/E2E/load/coverage NOT run; lint FAIL locally (CRLF Prettier: API 1018 errors/49 warnings, web 6434 errors/74 warnings); duplicate test folders; coverage thresholds not demonstrated; CI tests not run |
| 7 | DevOps, Deployment, Observability & DR | **2 / 10** | Compose stack with Postgres/Redis/RabbitMQ/MinIO/Prometheus/Alertmanager/Grafana/Loki/Jaeger; three Dockerfiles; k8s base + staging/prod overlays + HPA/PDB patches; CI + CD workflows; Prometheus rules/tests; load/smoke/heartbeat scripts; Grafana dashboards | Compose dev-only, unpinned images, insecure defaults, missing env vars, no restart policies/API healthcheck; AI/web/API Dockerfiles broken; nginx route broken; k8s placeholder image tags/secrets/namespace/probes; CD not gated on CI, overwrites image tags, echo-only approval, fake rollback; Trivy scans unpushed image; no log shipper to Loki; no backup/restore; no live pipeline evidence; published load/security reports unsupported |
| 8 | Documentation & Portfolio Honesty | **2 / 10** | Extensive docs (01–07 architecture/ADRs, dev, testing, devops, security, guides), README, CHANGELOG, REMEDIATION, audit folder; coherent product narrative | Severe internal contradictions: `audit-report.md` 10/10 PASSED vs `quality-scorecard.md` 7.5 NOT READY vs this audit; security report claims 0 vulns/RLS/ClamAV/TLS contradicted by scan/code; load report claims PASS with sample output; CHANGELOG claims nonexistent AI files/10/10 coverage; README quick-start commands fail (workspaces, `.env.development`, migration, web `test`); 31 commits in ~70 minutes with dirty lockfile and duplicate branch; claims not linked to artifacts |

## Weighted view

| Category | Weight | Score | Weighted |
|---|---:|---:|---:|
| Architecture | 10% | 4 | 0.40 |
| Security & Auth | 20% | 2 | 0.40 |
| Data & Multi-Tenancy | 15% | 2 | 0.30 |
| Core Functionality | 20% | 3 | 0.60 |
| AI / ML | 10% | 2 | 0.20 |
| Testing & Quality | 10% | 3 | 0.30 |
| DevOps / Observability / DR | 10% | 2 | 0.20 |
| Documentation & Honesty | 5% | 2 | 0.10 |
| **Overall** | **100%** | | **2.50 / 10** |

Unweighted mean is also 2.5/10.

## Release gate checklist

| Gate | Required | Verified current | Status |
|---|---|---|---|
| API type-check | pass | pass | ✅ |
| Web type-check/build | pass | 5 TS errors / build fails | ❌ |
| Unit tests (API) | pass + coverage | 260 pass, coverage not run | ⚠️ partial |
| Unit tests (Web) | pass + coverage | 24 pass, coverage not run | ⚠️ partial |
| AI tests | pass | collection error (deps missing) | ❌ |
| Integration tests | pass | not run (stack broken) | ❌ |
| E2E tests | pass | not run (stack broken) | ❌ |
| Lint clean (no fix) | pass | fails (CRLF; CI uses `--fix`) | ❌ |
| Auth end-to-end | pass | cookie/bearer broken, tenant/permissions dropped | ❌ |
| Tenant isolation / RLS | 100% + tests | 0 RLS, IDOR present | ❌ |
| Prod dependency high/critical | 0 | API 14 high prod; Web 0 prod (6 high dev) | ❌ |
| Container builds & routing | pass | Dockerfiles/nginx broken, daemon not running | ❌ |
| Migrations up/down | pass | CLI `-d` missing, no data-source | ❌ |
| CI/CD gating | pass | ungated CD, broken image tags/scans | ❌ |
| Backup/restore tested | pass | absent | ❌ |
| Docs claims reconciled | pass | contradicted by evidence | ❌ |

## Minimum bar to reach "credible production candidate" (7/10)

All W0–W4 exit criteria met with linked CI artifacts, RLS + cross-tenant tests passing, zero
high/critical production dependency issues, real staging deploy + smoke + rollback drill,
committed AI evaluation (or truthful scoping), and docs reconciled without overclaims. AI/RAG
depth (W5) and full UX polish (W6) can follow without blocking a limited production pilot once
security, tenancy, reliability, and release controls are proven.
