# 01 — Complete Repository Inventory

**Audited commit:** `main` @ `034369c` ("fix: resolve all frontend ESLint errors, fix backend warnings, fix AI datetime deprecation")
**Tracked files:** 502 (excluding `node_modules`, `.git`)

## 1. File distribution

| Area | Tracked files | Notes |
|---|---:|---|
| `apps/api` | 292 | 263 TS files in `src/` (~18,589 lines); 20 test files (~3,245 lines incl. tests); 2 migrations; seed script |
| `apps/web` | 71 | 53 TS/TSX files in `src/` (~6,226 lines); 4 files in `tests/`; Playwright specs in `tests/e2e` |
| `apps/ai` | 33 | 21 Python files in `app/` (~1,732 lines); 3 in `services/` (note: `app/services` also present); 7 test files; no data/eval artifacts |
| `docs` | 55 | 01-discovery, 02-architecture (+ADRs), 03-development, 04-testing, 05-devops, 06-security, 07-documentation, 08-audit |
| `infra` / `docker` / `k8s` | 31 | Dockerfiles, nginx.conf, Prometheus/Grafana/Alertmanager/Loki config, k8s base + staging/production overlays |
| `.github` | 3 | `ci.yml` (288 lines), `cd-staging.yml` (98 lines), `cd-production.yml` (114 lines) |
| Root / other | 17 | README, CHANGELOG, REMEDIATION, LICENSE, docker-compose.yml, `.env.example`, `package.json`, `.gitignore`, etc. |
| **Total** | **502** | |

## 2. Application services

### Backend — `apps/api` (NestJS 10, TypeScript)
Modules under `src/modules/`:
- `auth` (26 files): JWT/local strategies, MFA, sessions, roles, permissions, controller, service
- `incidents` (24): tickets, comments, attachments, audit
- `notifications` (26): in-app/email/webhook
- `kb` (23): knowledge base articles/categories/feedback
- `catalog` (23): service catalog/requests
- `changes` (20): change requests/approvals
- `analytics` (19): dashboards/reports
- `problems` (19): problems/known errors/RCA links
- `sla` (18): policies/breaches/escalations
- `ai-client` (3), `attachments` (1), `events` (2), `audit` (0 files)

Common layer: `common/controllers` (health, metrics), `common/guards` (roles, permissions), `common/interceptors` (audit, logging, transform), `common/filters`, `common/middleware`, `common/services`, `config` (`configuration.ts`, `validation.ts`), `database/migrations` (2 files).

Migrations:
- `1735296000000-InitialSchema.ts` — tenants, users, roles, permissions, user_roles, role_permissions, sessions, audit_logs, seed roles/permissions, indexes
- `1735297000000-ITSMDomainSchema.ts` — ticket_categories, ticket_priorities, tickets, comments, attachments, audit, SLA, problems, KB, service catalog, changes, analytics, notifications

**No RLS statements exist in either migration** (see `09-database-tenant-isolation-report.md`).

### AI service — `apps/ai` (FastAPI, Python)
- `app/main.py` — app, lifespan startup training, metrics, health, admin `/train` and `/evaluate`
- `app/api/v1/endpoints/`: `triage.py`, `chatbot.py`, `kb_generation.py`, `prediction.py`, `anomaly.py`
- `app/models/triage_model.py` — sentence-transformers + calibrated sklearn classifiers
- `app/services/`: `llm_service.py`, `kb_generation_service.py`, `model_registry.py`, `model_loader.py`, `training_service.py`, `evaluation_service.py`
- `tests/`: 6 test files (417 lines)
- `data/eval/`: empty (no persisted evaluation results)

### Frontend — `apps/web` (React 18 + TypeScript + Vite 8 + Tailwind + TanStack Query)
- `src/pages/`: auth, dashboard, incidents, problems, changes, catalog, kb, analytics, notifications, chatbot, admin, settings
- `src/components/`: layout, incidents, catalog, dashboard, kb, analytics, notifications, ui
- `src/lib/`: `api.ts`, `auth.tsx`, utils
- `src/tests/unit/`: 6 test files (accessibility x2, api, auth-hook, dark-mode, utils)
- `tests/e2e/`: 3 Playwright specs (auth, ticket-lifecycle, mobile-ticket)

## 3. Infrastructure and deployment

- `docker-compose.yml` — local dev stack: db, redis, rabbitmq, minio, api, ai, web, prometheus, alertmanager, grafana, loki, jaeger
- Dockerfiles: `docker/api.Dockerfile`, `docker/ai.Dockerfile`, `docker/web.Dockerfile`, `docker/nginx.conf`, `docker/.dockerignore` (not at build context root)
- `k8s/base/`: namespace + serviceaccounts, api/ai/web deployment+service, ingress, kustomization (configMapGenerator/secretGenerator with `${VAR}` literals)
- `k8s/overlays/staging/`: replica patches only
- `k8s/overlays/production/`: replicas, HPA, PDB patches
- `infra/`: Prometheus config + alert rules, Alertmanager config, Grafana provisioning/dashboards, Loki config
- `grafana/`: dashboard JSON

## 4. CI/CD workflows

- `ci.yml` — jobs: lint-backend, lint-frontend, lint-ai, test-backend, test-frontend, test-ai, integration-backend, build-images (push:false), security-deps, security-container, gate
- `cd-staging.yml` — on push `main`; builds & pushes 3 images; `kubectl apply -k k8s/overlays/staging`; rollout status in `itsm-staging`; Playwright smoke
- `cd-production.yml` — on push `main` + workflow_dispatch; approve-production (echo only); deploy to `itsm`; smoke; rollback "history" check only

## 5. Scripts and docs

- `scripts/load/`: `test.js`, `itsm-load-test.js`, `load-test-report.md` (claims PASS — unverifiable)
- `scripts/security/zap-baseline-scan.yaml`
- `scripts/smoke/smoke-test.sh`
- `scripts/synthetic/heartbeat.js`
- `docs/08-audit/` prior artifacts: `audit-report.md` (claims 10/10 PASSED), `quality-scorecard.md` (7.5 NOT READY), `AUDIT-SUMMARY.md`, plus 10 numbered files.
- Documentation set under `docs/01..07` is extensive (architecture, ADRs, guides, test strategy, deployment guide).

## 6. Git state

- Branch: `main`, tracking `origin/main` at `034369c`.
- Local branches: `main`, `w0-engineering-foundation` (same commit `034369c`).
- 31 commits total, all authored 2026-12-30 between ~12:00 and 13:10.
- Working tree dirty BEFORE audit: `apps/api/package-lock.json` modified (not caused by this audit).
- No `.env.development` tracked (only `.env.example`); local untracked `.env.development` exists with dev-only credentials.
- No root `.dockerignore` (and `.gitignore` explicitly ignores `/.dockerignore`); only `docker/.dockerignore` exists, which is not on the build context root.
