# ResolveIQ — AI-Powered IT Service Management & Incident Resolution Platform

> An industry-grade, ITIL-aligned ITSM platform: incident, service request, problem, change, knowledge, CMDB/asset,
> SLA, notification, workflow, reporting and administration modules — plus a provider-independent AI layer
> (offline deterministic engine + local **Ollama** LLM + optional **OpenAI**) delivering triage, RAG knowledge chat,
> troubleshooting, root-cause analysis, duplicate detection, response drafting, operational insights and a copilot.

[![CI](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Stack](https://img.shields.io/badge/Stack-NestJS%20%C2%B7%20React%20%C2%B7%20Prisma%20%C2%B7%20SQLite%2FPostgres-6366f1)
![AI](https://img.shields.io/badge/AI-Local%20Engine%20%C2%B7%20Ollama%20%C2%B7%20OpenAI-8b5cf6)
![Tests](https://img.shields.io/badge/Tests-85%20API%20%C2%B7%207%20Web%20%C2%B7%2056%20Smoke%20%C2%B7%2014%20Playwright-10b981)
![Accessibility](https://img.shields.io/badge/A11y-WCAG%202.1%20A%2FAA%20%C2%B7%200%20violations-0ea5e9)

**Repository:** <https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform> · **Stack:** NestJS 10 · React 18 · Prisma 6 · TypeScript 5.7 · SQLite / PostgreSQL · Docker

---

## ✨ Highlights

- **12 ITSM domains** with ~50 data models and ~40 metadata-driven CRUD resources.
- **Full incident lifecycle**: validated state machine, impact×urgency→priority matrix, SLA due dates + background breach scanner, comments/public-vs-internal notes, attachments, watchers, history timeline, relations and duplicate linking.
- **9 AI capabilities** behind one provider interface with an automatic fallback chain — the app is fully functional **offline with zero API keys**.
- **RAG knowledge assistant** with lexical retrieval + citations; Markdown article authoring with one-click AI drafting.
- **Real-time** notifications over Socket.IO, transactional **outbox → signed webhook** relay with HMAC signatures, exponential-backoff retries and per-endpoint delivery records, plus an in-app notification center and **nodemailer SMTP email delivery** (in-memory JSON transport fallback when no SMTP host is configured).
- **Real ITSM workflows**: a condition→action **rules engine** (auto-priority/assignment/team/tags/notifications), request **submit → approve/reject → fulfil** lifecycle with a polymorphic approval queue for requests and changes, **escalation rules** executed by the SLA scanner, and **knowledge article version snapshots**.
- **RBAC** with 6 roles and ~40 fine-grained permissions shared between API guards and the React UI — nav, routes, buttons and the Admin tabs are all permission-aware; owner/role-based row scoping is enforced on REST **and** AI/analytics endpoints.
- **Polished UI**: light/dark themes, responsive layout, table + Kanban views, Recharts analytics, React Flow CMDB graph, command-style navigation, toasts, modals and skeletons.
- **Accessible**: WCAG 2.1 A/AA audited with axe-core — **0 violations across 11 pages**, labelled icon controls, keyboard-focusable scrollable tables, colour-contrast-tuned theme tokens, and a Playwright accessibility gate in CI.
- **Performance-tested**: a zero-dependency load harness (`scripts/load-test.mjs`) reports p50/p95/p99 latency, throughput and error rates across health, incident list, dashboard and AI triage; baseline published in [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md).
- **One-command local run** with SQLite (no external services), **or** Docker Compose with PostgreSQL + Redis.
- **Verified**: TypeScript API build, production web build, 85/85 API unit tests (Jest, 16 suites), 7/7 web unit tests (Vitest), 56/56 end-to-end API smoke checks (authz/BOLA, lifecycle, workflow, approvals, versioning, reports, SLA, TOTP MFA + recovery codes, attachment security, email), and 14/14 Playwright checks - 2 browser walkthroughs with zero uncaught page errors, 2 role-based-access E2E checks, 6 desktop accessibility checks and 4 mobile accessibility checks.
- **Production data path**: a committed Prisma **baseline migration** (`prisma/migrations/...`) is applied with `prisma migrate deploy` in CI and verified on a fresh database; the zero-config local path still uses `db push` + seed.

---

## 📸 Product Screenshots

| Dashboard | Incident workspace |
|---|---|
| ![Dashboard](docs/screenshots/01-dashboard.png) | ![Incident detail](docs/screenshots/03-incident-detail.png) |
| **Kanban board** | **AI Copilot** |
| ![Kanban](docs/screenshots/12-kanban.png) | ![Copilot](docs/screenshots/13-copilot.png) |
| **Service catalog** | **Knowledge base** |
| ![Catalog](docs/screenshots/04-catalog.png) | ![Knowledge](docs/screenshots/05-knowledge.png) |
| **CMDB graph** | **Reports & analytics** |
| ![CMDB](docs/screenshots/06-cmdb.png) | ![Reports](docs/screenshots/08-reports.png) |
| **Administration** | **Mobile (responsive)** |
| ![Admin](docs/screenshots/09-admin.png) | ![Mobile](docs/screenshots/14-mobile.png) |

<details><summary>More screens</summary>

![Incidents list](docs/screenshots/02-incidents.png)
![SLA](docs/screenshots/07-sla.png)
![Notifications](docs/screenshots/10-notifications.png)
![Profile](docs/screenshots/11-profile.png)

</details>

---

## 🚀 Quick Start (Windows / macOS / Linux)

### Clone the repository (GitHub)

```bash
git clone https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform.git
cd AI-Powered-ITSM-Platform
npm install
npm run db:setup     # generate Prisma client, create SQLite DB and seed demo data
npm run dev          # API on :3001 and web on :5173
```

> A normal clone lives in a folder without `&`, so the `npm` scripts work directly.
> The junction workaround below is only needed for this machine's original path under `C:\xampp\htdocs\`.

### Prerequisites

- **Node.js ≥ 20** (developed on Node 24) and npm ≥ 10
- *(Optional)* **Docker Desktop** for the PostgreSQL/Redis stack
- *(Optional)* **Ollama** for a real local LLM — the app already detects installed models

> ### ⚠️ Important for this machine: the folder path contains `&`
> The physical path `C:\xampp\htdocs\AI-Powered IT Service Management & Incident Resolution Platform` contains `&`,
> which is a command separator in Windows `cmd.exe` and breaks `npm` script shims (`tsc`, `vite`, `jest`, …).
> **Use the provided junction path `C:\dev\resolveiq`** — it points to the same files, so nothing is moved.
>
> ```powershell
> # One-time setup (already created on this machine)
> New-Item -ItemType Junction -Path C:\dev\resolveiq `
>   -Target "C:\xampp\htdocs\AI-Powered IT Service Management & Incident Resolution Platform"
> ```
>
> Then run all commands from **`C:\dev\resolveiq`**. (PowerShell and direct `node` invocations tolerate `&`; the junction keeps npm scripts reliable.)

### Option A — Zero-config local run (SQLite, recommended for demos)

```powershell
cd C:\dev\resolveiq
npm install
npm run db:setup     # generates Prisma client, creates SQLite DB and seeds demo data
npm run dev          # starts API (:3001) and Web (:5173) concurrently
```

Open **http://localhost:5173** and sign in:

| Role          | Email                    | Password      |
|---------------|--------------------------|---------------|
| Administrator | `admin@resolveiq.local`  | `Resolve@123` |
| Manager       | `manager@resolveiq.local`| `Resolve@123` |
| Team lead     | `lead@resolveiq.local`   | `Resolve@123` |
| Agent         | `agent@resolveiq.local`  | `Resolve@123` |
| Agent 2       | `agent2@resolveiq.local`  | `Resolve@123` |
| End user      | `user@resolveiq.local`   | `Resolve@123` |
| End user 2    | `user2@resolveiq.local`   | `Resolve@123` |

> The login screen also has one-click demo-account buttons.

Useful URLs while developing:

- Web app: **http://localhost:5173**
- API base: **http://localhost:3001/api/v1**
- Health: **http://localhost:3001/health**
- Swagger / OpenAPI: **http://localhost:3001/api/docs**

### Option B — Production-style with Docker (PostgreSQL + Redis)

```bash
cp .env.example .env          # then edit secrets
docker compose up --build
```

The Compose stack runs PostgreSQL 16, Redis 7, the NestJS API (with migration/seed), and the web app behind Nginx.
See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

### Option C — Production build locally

```powershell
npm run build                 # shared + api + web
npm run start:api             # node apps/api/dist/main.js  (serves API + Swagger)
npm run preview -w @resolveiq/web   # serves the built UI on :4173 with /api proxy
```

---

## 🧱 Architecture

```
┌─────────────────────────────── React 18 + Vite 5 ───────────────────────────────┐
│  Pages · Resource Engine · TanStack Query · Zustand · Recharts · React Flow     │
│  Tailwind + design tokens · Socket.IO client · AI Copilot drawer                 │
└───────────────┬───────────────────────────────────────────────┬─────────────────┘
                │ REST /api/v1 (JWT)                             │ Socket.IO
┌───────────────▼───────────────────────────────────────────────▼─────────────────┐
│                            NestJS 10 API  (apps/api)                              │
│  Auth/RBAC · Incidents · SLA · Catalog/Requests · Problems · Changes · KB · CMDB  │
│  Notifications · Workflow · Reports · Audit · Resources(generic CRUD) · AI        │
│         Outbox+Webhooks · SLA scanner · Prisma · Guards/Interceptors/Filters      │
└───────┬───────────────────────────┬───────────────────────────┬──────────────────┘
        │ Prisma                    │                           │ fetch
┌───────▼────────┐          ┌───────▼────────┐         ┌────────▼─────────┐
│ SQLite (dev)   │          │ PostgreSQL 16  │         │ Ollama / OpenAI  │
│ or Postgres    │          │ + Redis 7      │         │ (optional LLM)   │
└────────────────┘          └────────────────┘         └──────────────────┘
```

The backend is a **modular monolith**. A metadata-driven `ResourcesModule` exposes validated, tenant-scoped,
audited CRUD for ~40 entities from a single registry, while high-value domains (incidents, AI, analytics,
notifications, auth) have dedicated services with business logic.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) and
[`docs/AI_ARCHITECTURE.md`](docs/AI_ARCHITECTURE.md).

---

## 🧩 Functional Coverage

| Domain | What is included |
|---|---|
| **Incident management** | Create/register, categorize, impact/urgency/priority, assignment, ownership, validated status transitions, escalation, public/internal comments, attachments, watchers, activity history, resolution + reopen, duplicate relations |
| **Service catalog & requests** | Categories, dynamic form schemas, request submission, **submit→approve/reject→fulfil lifecycle**, requester/staff comments, polymorphic approvals for requests and changes, SLA |
| **Problem management** | Problems, incident links, root cause, workarounds, known errors |
| **Change management** | Change requests, type/risk/impact, CAB approvals, tasks, scheduling, rollback/test/implementation plans, PIR & lessons |
| **Knowledge** | Categories, Markdown articles, **real version snapshots + history**, publish workflow, feedback, full-text-ish search, incident linking, AI drafting, RAG chat |
| **CMDB / assets** | Assets with lifecycle, configuration items, relationships, asset history, dependency graph |
| **SLA** | Policies per priority/category, response & resolution targets, business-hours calendar math, background breach detection, **executed escalation rules** (notifications + optional reassignment), on-demand scan API |
| **Users & teams** | Users, departments, teams, membership, 6 roles, ~40 permissions, account status, login history |
| **Notifications** | In-app + realtime + **SMTP email via nodemailer** (preference-aware, safe JSON fallback), templates, outbox events, **HMAC-signed webhooks with exponential-backoff retries** |
| **Workflow** | **Executed** condition→action rules engine (JSON conditions/actions): priority/category/status, assignment/team/tags, notifications; hooks incident and request/change writes |
| **Reporting** | Live dashboard, trends/distributions/workload, agent performance, CSV export for every domain, report definitions |
| **Administration** | User CRUD, teams/departments, workflow, catalog, webhooks, AI prompts/provider governance, audit logs, settings |

### AI capabilities (`/api/v1/ai/*`)

1. Auto **triage** (category, impact/urgency/priority, least-loaded assignee)
2. **Troubleshooting** assistant with runbooks + cited KB articles
3. **Root-cause analysis** across related incidents
4. **Knowledge (RAG) chat** with citations
5. **Response / resolution drafting**
6. **Duplicate detection** via token + cosine/Jaccard similarity
7. **Service-desk copilot** (live stats + retrieval + actions)
8. **Operational insights** (trends, recurring terms, recommendations)
9. **KB article generation** from incidents/topics

Provider chain: deterministic **local engine → Ollama (`qwen3:4b` default) → OpenAI**, with timeouts,
circuit-friendly fallbacks, structured-output tolerance and an `AiInteraction` audit log.

---

## 🧪 Testing & Quality

```powershell
npm run build                 # type-checks API (tsc) and builds web (vite)
node scripts/smoke-test.mjs   # 56 end-to-end API checks (requires API on :3001)
npm run test -w @resolveiq/api
npm run test:web              # Vitest unit tests (7 tests)
npx playwright test --config apps/web/playwright.config.ts   # 2 walkthroughs + 2 RBAC + 6 accessibility
node apps/web/e2e/a11y-scan.mjs   # full 11-page axe-core audit → docs/ACCESSIBILITY.md (web on :5173 or :4173)
node scripts/load-test.mjs        # load benchmark → docs/PERFORMANCE.md (API on :3001, THROTTLE_LIMIT=100000)
```

The same gates run automatically in GitHub Actions on every push to `main` and on every pull request
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)): the API job builds, runs Jest, pushes and seeds SQLite, starts the API and runs the 56 smoke checks; the web job builds, runs Vitest, installs Chromium and runs the Playwright walkthrough **and accessibility suite** against the production preview.

- **API smoke suite** (`scripts/smoke-test.mjs`): auth, RBAC 401/403, incident create→transition→comment,
  AI endpoints, generic resources, end-user row scoping, **AI/analytics BOLA checks**, user-edit regression,
  **workflow auto-routing**, the full **request→approval→fulfil** lifecycle, **KB versioning**, saved-report runs,
  the SLA scan, the TOTP MFA setup-challenge-login-disable lifecycle **with single-use recovery codes**, **attachment upload security** (allowed types accepted, executables rejected) and the **email pipeline** test. **56/56 passing.**
- **Unit tests**: **85/85 API** (Jest, 16 suites: SLA time math, SLA policies/breaches/escalations, AI engine, pagination, domain rules, workflow engine, webhook signing, incident access scope, incidents service, request lifecycle, resource authorization/query builder/soft delete, analytics dashboard/CSV/reports, users service, TOTP, MFA crypto, SMTP email delivery) and **7/7 web** (Vitest: utils + permission/nav filtering).
- **Playwright E2E**: login, dashboard, incidents, detail, knowledge, CMDB, admin and key interactions (**2/2**), role-based nav/route-guard checks (**2/2**), the axe accessibility gate (**6/6**) and mobile-viewport accessibility scans (**4/4**) - **14/14 passing.**
- **Accessibility**: axe-core WCAG 2.1 A/AA scans of Dashboard, Incidents, Incident detail, Catalog, Knowledge and Admin run as Playwright tests (**6/6 passing**); the full 11-page audit reports **0 violations** in [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md).
- **Performance**: baseline against the dev/SQLite API — health 401 req/s (p95 99 ms), incident list 139 req/s (p95 274 ms), dashboard 93 req/s (p95 192 ms), AI triage 16.5 req/s (p95 678 ms), 0% errors — see [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md).
- Security: bcrypt password hashing, rotating refresh tokens (hashed at rest), **dependency-free TOTP MFA**
  (RFC 6238 enrollment + login challenge, **single-use recovery codes**, and **AES-256-GCM encrypted secrets
  at rest**), JWT secrets via env with a production boot guard, global validation pipe, CORS allow-list,
  Helmet + rate limiting, role/permission guards, tenant + owner row scoping (REST, AI and analytics),
  HMAC-signed webhooks, CSV-injection hardening and an audit trail.

See [`docs/TESTING.md`](docs/TESTING.md) and [`docs/SECURITY.md`](docs/SECURITY.md).

---

## 📁 Project Structure

```
├─ apps/
│  ├─ api/                     NestJS API
│  │  ├─ prisma/schema.prisma   ~50 models (SQLite dev / Postgres prod)
│  │  ├─ prisma/seed.ts         Acme Corp demo dataset
│  │  └─ src/{auth,users,incidents,sla,resources,ai,analytics,
│  │          notifications,outbox,audit,health,database,common,config}
│  └─ web/                     React SPA
│     ├─ e2e/                  Playwright specs (walkthrough, lifecycle, accessibility scan)
│     └─ src/{pages,components,resources,store,lib}
├─ packages/shared/            Enums + RBAC permission matrix (API & UI share)
├─ scripts/                    Smoke test, load-test harness, setup helpers
├─ docs/                       Full documentation set (incl. ACCESSIBILITY.md, PERFORMANCE.md)
├─ docker-compose.yml          Postgres + Redis + API + Web
└─ .github/workflows/ci.yml    CI pipeline
```

---

## 🔑 Environment Variables

Copy `apps/api/.env.example` → `apps/api/.env` (already created for local dev). Key variables:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | API port |
| `DATABASE_URL` | `file:./resolveiq.db` | SQLite or `postgresql://…` |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | dev values | **Override in production** |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allow-list |
| `AI_PROVIDER` | `local` | `local` \| `ollama` \| `openai` |
| `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | `http://localhost:11434` / `qwen3:4b` | Local LLM |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | empty / `gpt-4o-mini` | Optional cloud LLM |
| `REDIS_URL` | empty | Optional (BullMQ/scale-out) |
| `THROTTLE_LIMIT` / `THROTTLE_TTL` | `300` / `60000` | Global rate limit: requests per IP per window (ms); raise for load tests |

---

## 📚 Documentation Index

- [Installation](docs/INSTALLATION.md) · [Architecture](docs/ARCHITECTURE.md) · [Database Design](docs/DATABASE_DESIGN.md)
- [API Documentation](docs/API_DOCUMENTATION.md) · [AI Architecture](docs/AI_ARCHITECTURE.md)
- [Security](docs/SECURITY.md) · [Testing](docs/TESTING.md) · [Deployment](docs/DEPLOYMENT.md)
- [Accessibility Report (WCAG 2.1 A/AA)](docs/ACCESSIBILITY.md) · [Performance & Load Test Report](docs/PERFORMANCE.md)
- [User Guide](docs/USER_GUIDE.md) · [Admin Guide](docs/ADMIN_GUIDE.md)
- [Development Progress](docs/DEVELOPMENT_PROGRESS.md) · [Release Checklist](docs/RELEASE_CHECKLIST.md) · [Known Limitations](docs/KNOWN_LIMITATIONS.md)

> The older `docs/EXISTING_FEATURE_AUDIT.md`, `IMPLEMENTATION_GAP_ANALYSIS.md` and `TECHNICAL_DEBT.md`
> were produced against an earlier prototype and describe many components that were not present on disk.
> They are retained for historical context; the documentation listed above reflects the **current** implementation.

---

## 📜 License

Released under the [MIT License](LICENSE).

See [`docs/SECURITY.md`](docs/SECURITY.md) for responsible-disclosure notes.
