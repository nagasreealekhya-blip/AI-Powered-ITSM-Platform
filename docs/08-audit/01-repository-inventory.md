# Repository Inventory (read-only audit)

**Scope:** `C:\xampp\htdocs\AI-Powered IT Service Management & Incident Resolution Platform`

## Git state

| Item | Value |
|------|-------|
| Branch | `main` (only local branch) |
| Remote | `origin/main` configured |
| Total commits | 30 |
| Commit dates | All dated 2026-12-30 (single day) — one-shot dump, not incremental history |
| README claim | 20 commits (inconsistent with actual 30) |
| REMEDIATION.md claim | 3 commits (inconsistent with actual 30) |

## Top-level structure

| Path | Purpose |
|------|---------|
| `apps/api/` | NestJS backend API (modular monolith, TypeScript) |
| `apps/ai/` | FastAPI AI microservice (Python) |
| `apps/web/` | React + Vite + Tailwind frontend (TypeScript) |
| `docker/` | Dockerfiles (`api.Dockerfile`, `ai.Dockerfile`, `web.Dockerfile`) + `nginx.conf` |
| `docker-compose.yml` | Local-development multi-service compose (NOT production) |
| `k8s/` | Kubernetes base + staging/production overlays |
| `infra/` | Prometheus config + alert rules |
| `grafana/` | Grafana provisioning (datasources, dashboards, alertmanager) |
| `scripts/` | Seed, smoke, load, synthetic heartbeat, ZAP baseline scan |
| `docs/` | Planning, architecture, testing, devops, security, documentation, audit |
| `.github/workflows/` | `ci.yml`, `cd-staging.yml`, `cd-production.yml` |
| `.env.example` | Example environment variables (includes example/placeholder secrets) |
| `.gitignore` | Git ignore rules |
| `package.json` | Root workspace (husky, lint-staged; workspaces: api, web, ai) |
| `CHANGELOG.md` | Changelog |
| `LICENSE` | MIT |
| `README.md` | Project README |
| `REMEDIATION.md` | Remediation runbook |

## apps/api (NestJS backend) — source files

**Entry/config:**
- `src/main.ts`
- `src/app.module.ts`
- `src/config/configuration.ts` (env defaults; secrets default to `''`)
- `src/config/validation.ts` (Joi schema; `DATABASE_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` required)

**Database:**
- `src/database/migrations/1735296000000-InitialSchema.ts` (tenants, users, roles, permissions, sessions, audit_logs, defaults; **no RLS**)
- `src/database/migrations/1735297000000-ITSMDomainSchema.ts` (tickets, SLA, problems, KB, changes, catalog, service requests, notifications, webhooks; **no RLS**)
- `src/scripts/seed.ts`

**Common:**
- `src/common/interceptors/audit.interceptor.ts` (audit logging on mutations)
- `src/common/interceptors/logging.interceptor.ts`, `transform.interceptor.ts`
- `src/common/filters/http-exception.filter.ts`
- `src/common/middleware/http-metrics.middleware.ts`
- `src/common/controllers/health.controller.ts`, `metrics.controller.ts`
- `src/common/guards/roles.guard.ts`, `permissions.guard.ts`
- `src/common/decorators/roles.decorator.ts`, `permissions.decorator.ts`, `current-user.decorator.ts`
- `src/common/services/metrics.service.ts`, `cache.service.ts`
- `src/common/enums/`

**Auth module:** `src/modules/auth/` (controller, service, DTOs, entities user/role/permission/user-role/role-permission/session, guards jwt/local, strategies jwt/local, MFA service)

**Incidents module:** `src/modules/incidents/` (controller, service, DTOs, entities ticket/comment/attachment/audit/priority/category, repository, enums)

**AI client module:** `src/modules/ai-client/` (circuit-breaker client to FastAPI triage)

**SLA module:** `src/modules/sla/` (controller, service, worker, DTOs, entities, repositories)

**Problems module:** `src/modules/problems/` (controller, service, DTOs, entities, repositories, enums)

**Changes module:** `src/modules/changes/` (controller, service, DTOs, enums)

**Catalog module:** `src/modules/catalog/` (controller, service, DTOs, entities service/service-request, repositories, enums)

**KB module:** `src/modules/kb/`
**Analytics module:** `src/modules/analytics/`
**Notifications module:** `src/modules/notifications/`
**Events module:** `src/modules/events/`

**Tests:**
- `src/test/unit/` — 18 unit spec files (services, controllers, guards, filters, interceptors)
- `src/test/integration/` — 8 integration spec files
- `test/jest-e2e.json`
- Coverage artifacts present but stale (`coverage/`, `lcov.info`, `clover.xml`)

**Config:** `package.json`, `package-lock.json`, `tsconfig.json`, `nest-cli.json`

## apps/ai (FastAPI AI service) — source files

- `app/main.py` (app factory, lifespan startup training, `/health`, `/metrics`, `/api/v1/ai/train`, `/api/v1/ai/evaluate`, Prometheus metrics, OpenTelemetry tracing)
- `app/api/v1/router.py`
- `app/api/v1/endpoints/triage.py` (POST /triage, GET /triage/status)
- `app/api/v1/endpoints/chatbot.py` (POST /chatbot; KB search + LLM fallback)
- `app/api/v1/endpoints/kb_generation.py`
- `app/api/v1/endpoints/prediction.py`
- `app/api/v1/endpoints/anomaly.py`
- `app/services/llm_service.py` (OpenAI-compatible client; `is_available = enabled && api_key`; falls back to None)
- `app/services/kb_generation_service.py`
- `app/services/evaluation_service.py`
- `app/services/model_loader.py`, `model_registry.py`, `training_service.py`
- `app/models/triage_model.py` (sentence-transformers + scikit-learn; confidence + Brier score)
- `app/eval/`
- Tests: `tests/test_api.py`, `test_triage_model.py`, `test_kb_generation.py`, `test_evaluation_service.py`, `test_evaluation.py`, `test_chatbot_endpoint.py`
- `requirements.txt`, `requirements-lint.txt`
- `__pycache__` artifacts present (should be gitignored)

## apps/web (React frontend) — source files

- `src/main.tsx`, `src/App.tsx`
- `src/lib/api.ts` (fetch client, HttpOnly credentials, 401 redirect)
- `src/lib/auth.tsx`, `src/lib/utils.ts`
- `src/hooks/useAuth.ts`
- `src/store/useIncidentStore.ts`, `src/store/index.ts`
- `src/services/incidents.ts`, `chatbot.ts`, `kb.ts`, `index.ts`
- `src/types/index.ts`
- Pages: `auth/Login.tsx`, `dashboard`, `incidents` (List/Create/Edit/Detail), `kb`, `catalog`, `changes`, `problems`, `analytics`, `notifications`, `chatbot`, `settings`, `admin/Users.tsx`, `admin/Roles.tsx`
- Components: `layout/Layout.tsx`, `layout/Sidebar.tsx`, `incidents/ChatbotWidget.tsx`, `incidents/ErrorBoundary.tsx`, `incidents/NotificationBell.tsx`, `incidents/SkeletonLoader.tsx`, `ui/*` (Button, Input, Select, Table, Card, Badge, Alert, Toast, Label)
- Tests: `src/tests/unit/` (utils, dark-mode, auth-hook, api, accessibility, accessibility-components), `src/tests/setup.ts`
- E2E: `tests/e2e/auth.spec.ts`, `ticket-lifecycle.spec.ts`, `mobile-ticket.spec.ts`
- Config: `package.json`, `package-lock.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `tailwind.config.js`, `postcss.config.js`
- Coverage artifacts present but stale (`coverage/`)

## Infrastructure & deployment files

| File | Notes |
|------|-------|
| `docker-compose.yml` | Local-dev stack; unpinned `latest` images; default credentials; dev commands; no restart policies |
| `docker/api.Dockerfile`, `docker/ai.Dockerfile`, `docker/web.Dockerfile` | Multi-stage, non-root (claimed) |
| `docker/nginx.conf` | Nginx config (TLS/headers claimed, not verified) |
| `k8s/base/` | `api-deployment.yaml`, `ai-deployment.yaml`, `web-deployment.yaml`, `ingress.yaml`, `namespace.yaml`, `kustomization.yaml` |
| `k8s/overlays/staging/` | replica overrides, kustomization |
| `k8s/overlays/production/` | replica overrides, HPA, PDB, kustomization |
| `infra/prometheus/prometheus.yml`, `alert_rules.yml` | Prometheus config |
| `infra/grafana/alertmanager.yml`, `provisioning/` | Alertmanager + Grafana provisioning |
| `grafana/dashboards/itsm-overview.json` | Grafana dashboard |
| `scripts/load/itsm-load-test.js`, `test.js`, `load-test-report.md` | k6 load test scripts |
| `scripts/synthetic/heartbeat.js` | Synthetic heartbeat |
| `scripts/security/zap-baseline-scan.yaml` | ZAP scan config |
| `scripts/smoke/smoke-test.sh` | Smoke test script |

## Documentation

| Directory | Contents |
|-----------|----------|
| `docs/01-discovery/` | Charter, personas, problem statements, functional/non-functional requirements, acceptance criteria |
| `docs/02-architecture/` | System architecture, database design, API contracts, AI architecture, security architecture, tech stack decision, folder structure, ADRs (ADR-000..ADR-010) |
| `docs/03-development/` | Coding standards |
| `docs/04-testing/` | Test strategy, accessibility audit report |
| `docs/05-devops/` | CI/CD pipeline, deployment guide, monitoring strategy, project plan, remediation plan to 10/10, release evidence template |
| `docs/06-security/` | Security policy, security scan report, security headers, accepted risks |
| `docs/07-documentation/` | User guide, admin guide, design system, demo (README, demo script) |
| `docs/08-audit/` | quality-scorecard.md (honest 7.5/10), audit-report.md (inflated 10/10), evidence-index.md (inflated) |

## Notes

- `node_modules`, `dist`, `build`, `.next`, `coverage`, `htmlcov`, `__pycache__`, `*.pyc`, `.env` files should be excluded via `.gitignore` — verify `.gitignore` covers Python `__pycache__` and `.env` files.
- Several `coverage/` directories contain stale reports (not evidence of current passing tests).
- `.env.example` contains placeholder secrets (`minioadmin`, `itsm_pass`, `replace-with-strong-secret-...`) — these are examples, but weak defaults should not be copy-pasted into production environments.
