# AI-Powered ITSM & Incident Resolution Platform

> **ResolveIQ** — an enterprise-grade, AI-assisted IT Service Management platform:
> incident/problem/change management, service catalog, knowledge base, SLA and
> escalation, notifications, analytics, multi-tenant security and an isolated
> AI microservice — delivered as an Nx-style npm workspace monorepo with Docker,
> Kubernetes, CI/CD and observability.

[![CI — Lint, Test, Build, Security Scan](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/actions/workflows/ci.yml)
[![CD — Staging](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/actions/workflows/cd-staging.yml/badge.svg?branch=main)](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/actions/workflows/cd-staging.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-20%20%7C%2022-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.104-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)

**Repository:** <https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform>

---

## 📑 Table of contents

- [Overview](#-overview)
- [What is included](#-what-is-included)
- [AI capabilities](#-ai-capabilities)
- [Architecture](#-architecture)
- [Technology stack](#-technology-stack)
- [Repository layout](#-repository-layout)
- [Quick start (Docker Compose)](#-quick-start-docker-compose)
- [Local development (without the full stack)](#-local-development-without-the-full-stack)
- [Ports & URLs](#-ports--urls)
- [Environment variables](#-environment-variables)
- [Testing](#-testing)
- [API documentation](#-api-documentation)
- [Documentation map](#-documentation-map)
- [Deployment & DevOps](#-deployment--devops)
- [Security](#-security)
- [Project status & honest gaps](#-project-status--honest-gaps)
- [Experimental prototype branch](#-experimental-prototype-branch)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🔎 Overview

ResolveIQ models the full ITIL-style service-desk lifecycle in a single
platform: tickets are created (manually or from AI triage/chatbot), classified,
prioritised, assigned, worked, escalated against SLAs, linked to problems and
changes, resolved, closed and audited. A service catalog handles standard
requests, a knowledge base captures reusable answers (with AI-assisted
drafting), and analytics track volume, SLA compliance and agent performance.

The system is built as a **modular NestJS monolith** plus an **isolated Python
FastAPI AI service** and a **React single-page application**, backed by
**PostgreSQL** (with row-level security for multi-tenancy), **Redis**,
**RabbitMQ** and **MinIO**. Production deployment assets include multi-stage
Dockerfiles, a production Compose file, Kustomize-based Kubernetes overlays
(staging + production), GitHub Actions pipelines and a Prometheus/Grafana/Loki/
Jaeger observability stack.

> **Evidence over claims.** This repository contains extensive self-audits and
> dated audit evidence. The code and docs are published as-is; see
> [Project status & honest gaps](#-project-status--honest-gaps) before treating
> anything as production-verified.

---

## ✨ What is included

### Core ITSM domains (NestJS API)

All modules below live under [`apps/api/src/modules`](apps/api/src/modules) and
follow a controller → service → repository → entity/DTO layering.

| Domain | Module | What is in the repository |
|--------|--------|---------------------------|
| **Incident management** | [`incidents`](apps/api/src/modules/incidents) | Ticket lifecycle with validated status transitions, categories/priorities, comments (internal/external), attachments, full audit history, requester/assignee, reopen, and paginated/filtered queries. |
| **Problem management** | [`problems`](apps/api/src/modules/problems) | Problem records, root-cause analysis, workarounds, known errors, and problem↔incident linking. |
| **Change management** | [`changes`](apps/api/src/modules/changes) | Change requests with type/risk/impact, CAB-style approvals, scheduling, rollback plans and post-implementation review fields. |
| **Service catalog** | [`catalog`](apps/api/src/modules/catalog) | Services with JSON form schemas, service requests, approval and fulfillment workflows. |
| **Knowledge base** | [`kb`](apps/api/src/modules/kb) | Articles, categories, feedback (helpful/not helpful), draft→published workflow, PostgreSQL full-text search and an `ai_generated` flag. |
| **SLA management** | [`sla`](apps/api/src/modules/sla) | SLA policies (response/resolution targets), breach records, escalations and a background [`sla-worker.ts`](apps/api/src/modules/sla/sla-worker.ts). |
| **Notifications** | [`notifications`](apps/api/src/modules/notifications) | In-app notifications, email service, a Socket.IO gateway, user preferences, webhook endpoints and webhook-delivery tracking. |
| **Analytics & reporting** | [`analytics`](apps/api/src/modules/analytics) | Dashboard metrics, ticket trends, SLA compliance, agent performance and custom-report DTOs/entities. |
| **Identity & access** | [`auth`](apps/api/src/modules/auth) | Users, roles, permissions, user-role and role-permission tables, sessions, local + JWT strategies, refresh-token family tracking, and TOTP MFA (Speakeasy/QR). |
| **AI client** | [`ai-client`](apps/api/src/modules/ai-client) | HTTP client to the FastAPI service with timeout and circuit-breaker handling. |
| **Events / integration** | [`events`](apps/api/src/modules/events) | Transactional outbox pattern with an outbox publisher for reliable RabbitMQ event delivery. |
| **Attachments** | [`attachments`](apps/api/src/modules/attachments) | Attachment service backed by the MinIO/S3 client. |

### Platform & cross-cutting concerns

- **Multi-tenancy** — shared database schema with **PostgreSQL row-level
  security (RLS)** and tenant-context/RLS middleware
  ([`common/middleware`](apps/api/src/common/middleware)).
- **Database migrations** — five TypeORM migrations covering the initial
  identity schema, the ITSM domain schema, RLS policies, the outbox table and
  session-token families:
  [`apps/api/src/database/migrations`](apps/api/src/database/migrations).
- **Security primitives** — roles/permissions/MFA guards, CSRF middleware,
  audit + logging interceptors, an RFC 7807 exception filter, response
  transform interceptor, and log/response redaction utilities.
- **Observability** — Terminus health checks, Prometheus metrics middleware and
  service, plus OpenTelemetry tracing in both the API and AI service.
- **Caching** — a shared cache service (Redis-backed configuration).
- **API documentation** — OpenAPI/Swagger UI served by the API.

### Frontend (React + Vite + Tailwind)

Located in [`apps/web`](apps/web/src):

- **Pages:** Login, Dashboard, Incident list/create/detail/edit, Problems,
  Changes, Service Catalog, Knowledge Base, Notifications, Analytics, Chatbot,
  Settings, and Admin **Users** / **Roles**.
- **Shared UI kit:** Button, Card, Badge, Input, Select, Label, Table, Alert,
  Toast, plus Skeleton loaders and an Error boundary.
- **App shell:** responsive `Layout` + `Sidebar`, notification bell, chatbot
  widget, auth context/hook, Axios HTTP client, Zustand stores and TanStack
  Query data fetching.
- **Tests:** Vitest + Testing Library unit/component tests (including
  accessibility checks) and Playwright E2E specs for auth and the ticket
  lifecycle.

### AI microservice (Python + FastAPI)

Located in [`apps/ai`](apps/ai/app):

- **Triage** — category, priority and assignee suggestions with confidence
  scores and a human-confirmation flag for low confidence.
- **Prediction & anomaly** endpoints and models.
- **Chatbot** endpoint with knowledge-base grounding and escalation support.
- **Knowledge-base generation** and human review endpoints.
- **Training & evaluation** services, a model registry, per-tenant models,
  drift detection and bias-audit scripts.
- Prometheus `/metrics`, OpenTelemetry instrumentation and service-to-service
  token authentication.

---

## 🤖 AI capabilities

| Capability | Backend support | Status in this repository |
|------------|-----------------|----------------------------|
| Incident auto-classification | FastAPI `/api/v1/ai/triage` + scikit-learn model | ✅ Implemented with confidence scores |
| Priority recommendation | Same triage response | ✅ Implemented |
| Smart assignment | Random-forest assignment model | ✅ Implemented |
| Offline model evaluation | `services/evaluation_service.py`, `scripts/run_evaluation.py` | ✅ Harness + report JSON present |
| Chatbot / first-line support | `/api/v1/ai/chatbot` | 🟡 Endpoint present; LLM-backed answers are disabled by default (`AI_ENABLE_LLM=false`) |
| AI KB article generation | `/api/v1/ai/kb/generate` | 🟡 Endpoint/service present; verify end-to-end behavior |
| Prediction & anomaly detection | `api/v1/endpoints/prediction.py`, `anomaly.py` | 🟡 Present; not runtime-verified here |
| Provider-independent LLM interface (OpenAI/Ollama) | — | ❌ Not on `main`; explored in the [prototype branch](#-experimental-prototype-branch) |
| RAG / vector semantic search | — | ❌ Not implemented (an unused `ai_vector` column is reserved in the schema) |
| Troubleshooting / RCA / duplicate detection / operational insights | — | ❌ Listed as gaps in the [gap analysis](docs/08-audit/agent-audit-2026-12-30/IMPLEMENTATION_GAP_ANALYSIS.md) |

The AI service is intentionally a **decision-support** system: every prediction
carries a confidence value, and low-confidence results require human
confirmation.

---

## 🏗️ Architecture

**Modular monolith (NestJS) + isolated AI microservice (FastAPI) + SPA (React).**

```
                          ┌──────────────────────────────┐
        Browser ─────────►│  React SPA (Vite / nginx)    │
                          │  apps/web  ·  :5173 / :80    │
                          └───────────────┬──────────────┘
                                         │ /api (proxy in dev)
                                         ▼
                          ┌──────────────────────────────┐
                          │  NestJS API  apps/api  :3000 │
                          │  /api/v1/*  ·  Swagger /api  │
                          │  RBAC · RLS · Outbox · OTel  │
                          └───┬───────┬───────┬───────┬──┘
            SQL/RLS           │       │       │       │
              ┌───────────────▼┐ ┌────▼────┐ ┌▼──────┐ ┌▼──────────────┐
              │ PostgreSQL 15  │ │ Redis 7 │ │RabbitMQ│ │ MinIO (S3)    │
              │ (multi-tenant)│ │         │ │  3    │ │ attachments   │
              └────────────────┘ └─────────┘ └───┬───┘ └───────────────┘
                                                 │ outbox events
                          ┌──────────────────────▼──────────────────────┐
                          │  FastAPI AI Service  apps/ai  :8000         │
                          │  triage · chatbot · prediction · KB gen     │
                          │  scikit-learn · sentence-transformers       │
                          └─────────────────────────────────────────────┘
```

**Key architectural patterns**

- **Bounded-context modules** — each ITSM domain owns its controller, service,
  repository, entities and DTOs.
- **Multi-tenancy with RLS** — tenant context is propagated by middleware and
  enforced by PostgreSQL policies in addition to application checks.
- **Transactional outbox** — domain changes and integration events are written
  atomically; the outbox publisher relays them to RabbitMQ.
- **Event-driven notifications** — assignment, SLA and approval events flow
  through the outbox into notifications/webhooks.
- **AI isolation** — the API calls the AI service over HTTP with a shared
  service token, timeout and circuit breaker; core ticketing still works when
  AI is unavailable.

Deep dives: [System Architecture](docs/02-architecture/system-architecture.md) ·
[AI Architecture](docs/02-architecture/ai-architecture.md) ·
[Security Architecture](docs/02-architecture/security-architecture.md) ·
[Database Design](docs/02-architecture/database-design.md) ·
[API Contracts](docs/02-architecture/api-contracts.md) ·
[ADR Index](docs/02-architecture/adrs/ADR-000-index.md).

---

## 🧰 Technology stack

| Layer | Technology | Version / notes |
|-------|------------|-----------------|
| Frontend framework | React + TypeScript | React 18, TypeScript 5 |
| Build / dev server | Vite | v8 (requires Node 20.19+ / 22.12+) |
| Styling | Tailwind CSS + PostCSS | Tailwind 3 |
| Client state/data | Zustand, TanStack Query, React Hook Form, Zod | — |
| Routing | React Router | v7 |
| UI / icons | Radix primitives, lucide-react, CVA, clsx, tailwind-merge | — |
| Frontend tests | Vitest, Testing Library, jsdom, axe-core, Playwright | unit + E2E + a11y |
| Backend framework | NestJS | v10 on Node 20 |
| ORM / database | TypeORM + `pg` | PostgreSQL 15 |
| Authentication | Passport (local + JWT), `@nestjs/jwt`, bcryptjs, Speakeasy (TOTP) | refresh-token rotation |
| Validation | class-validator / class-transformer + Joi (config) | global `ValidationPipe` |
| API docs | `@nestjs/swagger` | UI at `/api` |
| Realtime | Socket.IO + `@nestjs/websockets` | notifications gateway |
| Queue / events | RabbitMQ + amqplib | outbox publisher |
| Cache | Redis (`redis` v4) | — |
| Object storage | MinIO (`minio` SDK) | S3-compatible |
| Email | Nodemailer | SMTP |
| Metrics / tracing | prom-client, OpenTelemetry | Prometheus + Jaeger |
| AI service | FastAPI + Uvicorn + Pydantic | Python 3.11, FastAPI 0.104 |
| ML | scikit-learn, NumPy, pandas, sentence-transformers | pinned in `requirements.txt` |
| AI data/cache | SQLAlchemy, asyncpg, Redis, aio-pika | — |
| Containers | Docker, multi-stage Dockerfiles, Docker Compose | non-root runtime images |
| Orchestration | Kubernetes + Kustomize | `base` + `staging`/`production` overlays |
| CI/CD | GitHub Actions | CI, CD-staging, CD-production workflows |
| Observability | Prometheus, Alertmanager, Grafana, Loki, Jaeger | dashboards + alert rules included |

Exact dependency pins: [`apps/api/package.json`](apps/api/package.json),
[`apps/web/package.json`](apps/web/package.json),
[`apps/ai/requirements.txt`](apps/ai/requirements.txt) and the root
[`package.json`](package.json) (npm workspaces + security `overrides`).

---

## 📁 Repository layout

```
AI-Powered-ITSM-Platform/
├── apps/
│   ├── api/                 # NestJS backend (modules, common platform, migrations, tests)
│   │   ├── src/
│   │   │   ├── common/      # guards, interceptors, filters, middleware, decorators, services
│   │   │   ├── config/      # configuration.ts + env validation
│   │   │   ├── database/    # data-source + TypeORM migrations
│   │   │   └── modules/     # incidents, problems, changes, catalog, kb, sla,
│   │   │                    # notifications, analytics, auth, events, ai-client, attachments
│   │   ├── scripts/seed.ts
│   │   └── test/            # Jest unit + integration specs
│   ├── web/                 # React + Vite SPA
│   │   ├── src/pages/       # dashboard, incidents, problems, changes, catalog, kb, ...
│   │   ├── src/components/  # ui kit + incident/layout components
│   │   ├── src/tests/       # Vitest setup + unit tests
│   │   └── tests/e2e/       # Playwright specs
│   └── ai/                  # FastAPI microservice
│       ├── app/api/         # v1 endpoints (triage, chatbot, prediction, anomaly, kb)
│       ├── app/models/      # triage model
│       ├── app/services/    # training, evaluation, registry, LLM, model loader
│       ├── scripts/         # evaluation runner
│       └── services/        # drift detection + bias audit
├── docker/                  # api / web / ai Dockerfiles + nginx.conf
├── docker-compose.yml       # local development stack (all services)
├── docker-compose.prod.yml  # production-oriented compose
├── k8s/                     # Kustomize base + staging/production overlays
├── infra/                   # Prometheus, Alertmanager, Grafana provisioning
├── grafana/dashboards/      # Grafana dashboard JSON
├── scripts/                 # backup, load tests, smoke test, synthetic heartbeat
├── .github/workflows/       # ci.yml, cd-staging.yml, cd-production.yml
├── docs/                    # 75 documents across 8 sections (see docs/INDEX.md)
├── CHANGELOG.md
├── REMEDIATION.md
└── README.md
```

---

## 🚀 Quick start (Docker Compose)

The fastest way to run the **complete stack** (API, AI, web and all backing
services) is Docker Compose.

### Prerequisites

- **Docker Desktop** (or Docker Engine + Compose v2) with at least ~6 GB RAM
  available for containers.
- **Git**.
- Ports **3000, 3001, 5173, 5432, 5672, 8000, 9000, 9001, 9090, 9093, 3100,
  15672, 16686** free on the host.

### 1. Clone

```bash
git clone https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform.git
cd AI-Powered-ITSM-Platform
```

### 2. Create the environment file

Compose reads variable substitution from a root `.env` file. The provided
example contains **development-only placeholder secrets**:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

For a local demo the placeholder values are sufficient. Before any real
deployment, replace `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` and
`AI_SERVICE_TOKEN` with strong random values (see
[Environment variables](#-environment-variables)).

### 3. Build and start the stack

```bash
docker compose up -d --build
```

This starts PostgreSQL, Redis, RabbitMQ, MinIO, the NestJS API, the FastAPI AI
service, the React web app (Vite dev server), Prometheus, Alertmanager,
Grafana, Loki and Jaeger.

Watch startup / health:

```bash
docker compose ps
docker compose logs -f api ai web
```

### 4. Run database migrations and seed data

```bash
docker compose exec api npm run migration:run
docker compose exec api npm run seed
```

### 5. Open the application

| Target | URL |
|--------|-----|
| Web application | <http://localhost:5173> |
| API base | <http://localhost:3000/api/v1> |
| Swagger / OpenAPI UI | <http://localhost:3000/api> |
| AI service docs (FastAPI) | <http://localhost:8000/docs> |
| AI health | <http://localhost:8000/health> |
| MinIO console | <http://localhost:9001> (`minioadmin` / `minioadmin`) |
| RabbitMQ management | <http://localhost:15672> (`guest` / `guest`) |
| Grafana | <http://localhost:3001> (`admin` / `admin`) |
| Prometheus | <http://localhost:9090> |
| Jaeger UI | <http://localhost:16686> |

Stop the stack:

```bash
docker compose down          # keep data volumes
docker compose down -v       # also delete all data volumes
```

> The Compose file ships well-known local development credentials for
> PostgreSQL (`itsm_user` / `itsm_pass` / `itsm_db`), MinIO, RabbitMQ and
> Grafana. **Do not reuse these in any exposed environment.**

---

## 💻 Local development (without the full stack)

Docker Compose is the supported path because the API expects PostgreSQL, Redis,
RabbitMQ and (for attachments) MinIO. To work on a single service:

### API (`apps/api`)

```bash
cd apps/api
npm install
# Provide DATABASE_*, REDIS_URL, RABBITMQ_URL, JWT_*, AI_SERVICE_URL/TOKEN ...
# (see the root .env.example), then:
npm run start:dev
```

Useful scripts: `npm run build`, `npm run start:dev`, `npm run migration:run`,
`npm run seed`, `npm run sla:worker`, `npm run test:unit`,
`npm run test:integration`.

### Web (`apps/web`)

```bash
cd apps/web
npm install
npm run dev          # http://localhost:5173, proxies /api -> http://localhost:3000
```

Other scripts: `npm run build`, `npm run test:unit`, `npm run test:e2e`
(run `npx playwright install` once for browsers), `npm run lint`.

### AI service (`apps/ai`)

```bash
cd apps/ai
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
# Export AI_SERVICE_TOKEN (must match the API), then:
uvicorn app.main:app --reload --port 8000
```

---

## 🔌 Ports & URLs

| Port | Service | Notes |
|-----:|---------|-------|
| 5173 | Web (Vite dev) | `/api` is proxied to the API |
| 80 / 8080 | Web (nginx production image) | Container exposes 80 |
| 3000 | NestJS API | Global prefix `/api/v1`; Swagger at `/api` |
| 8000 | FastAPI AI | Routes under `/api/v1/ai`; docs at `/docs` |
| 5432 | PostgreSQL 15 | — |
| 6379 | Redis 7 | — |
| 5672 / 15672 | RabbitMQ / management UI | — |
| 9000 / 9001 | MinIO S3 API / console | — |
| 9090 / 9093 | Prometheus / Alertmanager | — |
| 3001 | Grafana (host) → container 3000 | — |
| 3100 | Loki | — |
| 16686 / 4318 | Jaeger UI / OTLP | — |

---

## 🔐 Environment variables

The canonical list with comments is [`.env.example`](.env.example). The most
important variables:

| Variable | Used by | Purpose |
|----------|---------|---------|
| `NODE_ENV`, `PORT` | API | Runtime mode and API port (default 3000) |
| `DATABASE_HOST/PORT/USER/PASSWORD/NAME`, `DATABASE_SSL` | API | PostgreSQL connection |
| `REDIS_URL` | API / AI | Cache and session/queue support |
| `RABBITMQ_URL` | API | Outbox event relay |
| `MINIO_ENDPOINT/ACCESS_KEY/SECRET_KEY/BUCKET` | API | Attachment storage |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL` | API | Token signing and lifetimes |
| `CORS_ORIGINS` | API / AI | Comma-separated allowed web origins |
| `AI_SERVICE_URL`, `AI_SERVICE_TOKEN` | API → AI | AI base URL and shared service token |
| `AI_ENABLE_LLM`, `AI_TRAIN_ON_STARTUP` | AI | Toggle live LLM calls and startup training |
| `AI_*_CONFIDENCE_THRESHOLD` | API / AI | Human-in-the-loop thresholds (default 0.7) |
| `SMTP_HOST/PORT/USER/PASS/FROM` | API | Email notifications |
| `TENANT_ISOLATION_ENABLED` | API | Enforce tenant context/RLS |
| `FEATURE_CHATBOT/TRIAGE/PREDICTION/SSO` | Platform | Feature flags |
| `SENTRY_DSN`, `PROMETHEUS_PORT`, `GRAFANA_PORT` | Ops | Observability |

Generate strong secrets, for example:

```bash
openssl rand -base64 32   # JWT secrets
openssl rand -base64 24   # AI_SERVICE_TOKEN
```

---

## 🧪 Testing

The repository contains unit, integration, E2E, AI and load-test assets.

```bash
# Whole workspace (API + web)
npm test

# Backend (Jest)
npm run test:unit -w apps/api
npm run test:integration -w apps/api
npm run test:e2e -w apps/api
npm run test:cov -w apps/api

# Frontend (Vitest + Playwright)
npm run test:unit -w apps/web
npm run test:e2e -w apps/web

# AI service (pytest)
cd apps/ai && pytest

# Load test (k6)
k6 run scripts/load/itsm-load-test.js

# Smoke test against a running environment
bash scripts/smoke/smoke-test.sh
```

> **Note:** test files and thresholds are committed, but the project's own
> audits record that not every suite has been executed and verified in this
> snapshot, and recent CI runs have failed. Treat a green local run as
> environment-specific and check the
> [Actions tab](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/actions)
> for pipeline status. See the [Test Strategy](docs/04-testing/test-strategy.md)
> and [Test Execution Report](docs/08-audit/04-test-execution-report.md).

---

## 📚 API documentation

- **REST API (NestJS):** interactive Swagger UI at
  <http://localhost:3000/api> when the API is running. The machine-readable
  OpenAPI document is generated from decorators; the static contract is
  documented in [API Contracts](docs/02-architecture/api-contracts.md).
- **AI service (FastAPI):** Swagger UI at <http://localhost:8000/docs> and
  ReDoc at <http://localhost:8000/redoc>. AI routes are mounted under
  `/api/v1/ai` and require the `X-AI-Service-Token` header for service calls.

---

## 📖 Documentation map

**👉 Full index of all 75 documents: [docs/INDEX.md](docs/INDEX.md).**

| Section | Contents | Entry point |
|---------|----------|-------------|
| 01 · Discovery | Charter, personas, problem statements, requirements, acceptance criteria | [Project Charter](docs/01-discovery/project-charter.md) |
| 02 · Architecture | System/AI/security architecture, DB design, API contracts, ADRs | [System Architecture](docs/02-architecture/system-architecture.md) |
| 03 · Development | Coding standards | [Coding Standards](docs/03-development/coding-standards.md) |
| 04 · Testing | Test strategy + accessibility audit | [Test Strategy](docs/04-testing/test-strategy.md) |
| 05 · DevOps | CI/CD, deployment, monitoring, plan, release evidence | [CI/CD Pipeline](docs/05-devops/ci-cd-pipeline.md) |
| 06 · Security | Policy, headers, scan report, accepted risks | [Security Policy](docs/06-security/security-policy.md) |
| 07 · Documentation | User guide, admin guide, demo script, design system | [User Guide](docs/07-documentation/user-guide/README.md) |
| 08 · Audit | Scorecard, registers, verified + agent audits, roadmap | [Audit Summary](docs/08-audit/AUDIT-SUMMARY.md) |

Top-level engineering documents: [CHANGELOG](CHANGELOG.md) ·
[REMEDIATION runbook](REMEDIATION.md) · [LICENSE](LICENSE).

---

## 🚢 Deployment & DevOps

- **Local development:** [`docker-compose.yml`](docker-compose.yml) with hot
  reload for API/web/AI.
- **Production-oriented Compose:**
  [`docker-compose.prod.yml`](docker-compose.prod.yml).
- **Kubernetes:** Kustomize layout in [`k8s/`](k8s) —
  [`base`](k8s/base/kustomization.yaml) Deployments/Services/Ingress/SA plus
  [`staging`](k8s/overlays/staging/kustomization.yaml) and
  [`production`](k8s/overlays/production/kustomization.yaml) overlays with
  replicas, HPAs and PodDisruptionBudgets.
- **CI:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs
  lint/type-check/build for API (Node 20), web (Node 22) and AI, plus tests and
  security scanning on pushes/PRs to `main`/`develop`.
- **CD:** [`cd-staging.yml`](.github/workflows/cd-staging.yml) and
  [`cd-production.yml`](.github/workflows/cd-production.yml) (the latter with a
  manual approval gate per the deployment guide).
- **Observability:** Prometheus config + alert rules
  ([`infra/prometheus`](infra/prometheus)), Grafana provisioning and dashboards
  ([`infra/grafana`](infra/grafana), [`grafana/dashboards`](grafana/dashboards)),
  Loki and Jaeger in Compose.
- **Operations scripts:** PostgreSQL
  [backup/restore script](scripts/backup.js),
  [smoke test](scripts/smoke/smoke-test.sh),
  [synthetic heartbeat](scripts/synthetic/heartbeat.js) and
  [k6 load test](scripts/load/itsm-load-test.js).

See the [Deployment Guide](docs/05-devops/deployment-guide.md),
[CI/CD Pipeline](docs/05-devops/ci-cd-pipeline.md) and
[Monitoring Strategy](docs/05-devops/monitoring-strategy.md).

---

## 🔒 Security

Implemented controls include:

- JWT access/refresh tokens with **refresh-token family tracking** and
  rotation, plus HttpOnly cookie support.
- **TOTP MFA** for privileged roles (admin/manager).
- **RBAC + fine-grained permissions** with roles/permissions guards.
- **Multi-tenant row-level security** in PostgreSQL with tenant-context
  middleware.
- **Rate limiting** via `@nestjs/throttler`, CSRF middleware and security
  headers guidance.
- Input validation/whitelisting, parameterised TypeORM queries, response
  redaction and an audit interceptor.
- Non-root, multi-stage container images and dependency/security scanning in
  CI.

Report a vulnerability according to the
[Security Policy](docs/06-security/security-policy.md). Security notes and
accepted risks: [security-headers](docs/06-security/security-headers.md) ·
[security-scan-report](docs/06-security/security-scan-report.md) ·
[accepted-risks](docs/06-security/accepted-risks.md).

> Secrets must be supplied via environment variables / a secret manager. Never
> commit real `.env` files.

---

## ⚠️ Project status & honest gaps

The repository is a **substantial, broad implementation and learning/portfolio
platform**, not a certified production release. The project's own documentation
is deliberately explicit about this:

- The independent self-audit
  ([quality scorecard](docs/08-audit/quality-scorecard.md)) scores the platform
  **7.5 / 10** and records **"not ready for the 9.5 release gate"**, with
  production-readiness, testing, UI verification and release-confidence
  categories at 7/10.
- The [REMEDIATION runbook](REMEDIATION.md) tracks the path from 7.5 → 9.5+,
  including dependency-vulnerability remediation and build issues.
- The dated [verified audit (2026-12-30)](docs/08-audit/verified-audit-2026-12-30/README.md)
  contains defect, vulnerability, missing-feature, broken-functionality, test,
  dependency, tenant-isolation, AI, Docker and UI/UX registers.
- The newly added [agent audit (2026-12-30)](docs/08-audit/agent-audit-2026-12-30/README.md)
  estimates the core ITSM modules at ~85–95% completeness but AI capabilities
  at ~25%, and highlights **AI provider independence**, **CMDB/asset lifecycle**,
  **RAG/vector search**, **secret management** and **verified test/CI gates**
  as the largest remaining gaps.

Before a production deployment, verify: a clean `npm ci && npm run build` for
both workspaces, green CI, executed test/coverage reports, dependency audit
triage, secret rotation, TLS/security headers, backup-restore testing and the
documented release checklist.

---

## 🧪 Experimental prototype branch

A separate, lightweight reference implementation is preserved on the
[`prototype/sqlite-ai-provider-2026-12-30`](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/tree/prototype/sqlite-ai-provider-2026-12-30)
branch. It explores the audit's top recommendation — a **provider-independent
AI interface with OpenAI + local Ollama adapters** — using SQLite
(`better-sqlite3`) and a minimal incident/CMDB/auth API. It is an isolated
snapshot/prototype (the web app there is only a scaffold) and is **not** the
main product line; the full platform remains on `main`.

---

## 🤝 Contributing

1. Fork the repository and create a branch from `main`.
2. Use **Conventional Commits**: `feat(scope): …`, `fix(scope): …`,
   `docs: …`, `test: …`, `chore: …`.
3. Follow the [Coding Standards](docs/03-development/coding-standards.md).
4. Add/update tests and documentation with your change.
5. Ensure lint, type-check, tests and the security scan pass locally where
   possible, then open a pull request (CI runs automatically).

Husky + lint-staged are configured at the workspace root.

---

## 📄 License

Released under the **[MIT License](LICENSE)**.

---

<p align="center">
  <sub>ResolveIQ — built as a complete, audited, evidence-driven ITSM engineering portfolio.</sub>
</p>
