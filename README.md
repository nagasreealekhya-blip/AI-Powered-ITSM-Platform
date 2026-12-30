# Prototype — SQLite + Provider-Independent AI (2026-12-30)

> ⚠️ **This is an isolated work-in-progress prototype branch, not the main
> product line.** The complete ResolveIQ platform (NestJS + PostgreSQL/TypeORM +
> FastAPI AI + React + Kubernetes + CI/CD) lives on
> [`main`](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform).
>
> 🔗 Back to the full project:
> [main README](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/blob/main/README.md)
> · [Documentation index](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/blob/main/docs/INDEX.md)

This branch preserves a **small, self-contained spike** created in the project
workspace on **30 December 2026**. It explores the #1 recommendation of the
accompanying audit — **AI provider independence with a local Ollama fallback** —
together with a lightweight **CMDB** module and a zero-infrastructure
**SQLite** database.

It is published verbatim (source code unchanged) so the exploratory work is not
lost. A few rough edges are documented honestly below.

---

## Why this prototype exists

The audit reports in [`docs/`](./docs) (also curated on `main` under
[`docs/08-audit/agent-audit-2026-12-30/`](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/tree/main/docs/08-audit/agent-audit-2026-12-30))
found that the main platform's AI calls were locked to a single FastAPI service
and that CMDB/asset management was only partially implemented. This spike tests
a simpler shape:

- an abstract **`AiProvider`** with **OpenAI** and **Ollama** adapters selected
  by `AI_PROVIDER`;
- an embedded **SQLite** database (via `better-sqlite3`) so the API can run
  without PostgreSQL/Redis/RabbitMQ;
- a minimal **incident** CRUD module;
- a minimal **CMDB** (assets, configuration items, relationships);
- email/password **auth** with JWT access + refresh tokens.

---

## What is in this snapshot

```
.
├── package.json                 # npm workspaces: apps/api + apps/web
├── package-lock.json
├── docker-compose.yml           # NOTE: aspirational — see "Current limitations"
├── docs/                        # The three audit/gap/debt reports (2026-12-30)
└── apps/
    ├── api/
    │   ├── Dockerfile
    │   ├── package.json
    │   ├── tsconfig.json
    │   ├── prisma/schema.prisma  # Design schema (not wired at runtime)
    │   └── src/
    │       ├── main.ts           # Bootstrap + Swagger (/api-docs), listens on 3001
    │       ├── app.module.ts
    │       ├── ai/               # Provider interface, factory, OpenAI + Ollama
    │       ├── auth/             # Register/login/refresh/revoke + JWT guard/strategy
    │       ├── database/         # SQLiteService (creates schema on init)
    │       ├── models/           # Incident interface
    │       └── modules/
    │           ├── incident/     # Incident CRUD + DTO
    │           └── cmdb/         # Assets, configuration items, relationships
    └── web/
        ├── Dockerfile
        └── package.json          # SCAFFOLD ONLY — no src/, index.html or tsconfig
```

---

## Data model

The running API uses the hand-written schema inside
[`sqlite.service.ts`](./apps/api/src/database/sqlite.service.ts). Tables:

| Table | Purpose |
|-------|---------|
| `users` | Accounts, roles (`USER`/`ADMIN`/…), status |
| `incidents` | Tickets with severity, priority, status, category, creator/assignee and soft-delete |
| `cmdb_assets` | Hardware/software assets (manufacturer, serial, location, owner, warranty) |
| `cmdb_configuration_items` | CIs attached to assets with environment/status/location |
| `cmdb_relationships` | Typed links between assets/CIs (`Contains`, `DependsOn`, `ConnectedTo`, …) |
| `refresh_tokens` | Hashed refresh tokens with expiry |

`updatedAt` is maintained by SQLite triggers for incidents and assets.

The separate [`prisma/schema.prisma`](./apps/api/prisma/schema.prisma) is a
**design-time domain model** (User, Incident, CmdbAsset,
CmdbConfigurationItem, CmdbRelationship, AiClassification, AuditLog). It is
not connected to the runtime — there is no Prisma service or migration runner,
and some declarations (e.g. `String[]`) target PostgreSQL rather than SQLite.

---

## HTTP API

> The prototype does **not** set a global `/api/v1` prefix (unlike `main`), and
> `main.ts` hard-codes port **3001**. Swagger is configured at **`/api-docs`**.

### Auth — `/auth`

| Method | Path | Body / notes |
|--------|------|--------------|
| POST | `/auth/register` | `{ email, password, role? }` → `{ accessToken, refreshToken }` |
| POST | `/auth/login` | `{ email, password }` → token pair |
| POST | `/auth/refresh` | `{ refreshToken }` → new token pair |
| POST | `/auth/revoke` | `{ refreshToken }` → `{ changes }` style result |

Access tokens are short-lived (15 m); refresh tokens are long-lived (30 d) and
their **bcrypt hashes** are stored in `refresh_tokens`.

### Incidents — `/incidents` 🔒

All routes require `Authorization: Bearer <accessToken>`.

| Method | Path | Notes |
|--------|------|-------|
| POST | `/incidents` | Create from `IncidentCreateDto` (`title`, `categoryId`, optional `description/severity/priority/status`) |
| GET | `/incidents` | List (service defaults to page 1 / 50; controller does not parse query params yet) |
| GET | `/incidents/:id` | Get one |
| PUT | `/incidents/:id` | Partial update |
| DELETE | `/incidents/:id` | Soft delete (`deletedAt`) |

### CMDB — `/cmdb` 🔒

| Method | Path | Notes |
|--------|------|-------|
| GET | `/cmdb` | List assets |
| POST | `/cmdb/assets` | `{ name, type, ownerId? }` |
| PUT | `/cmdb/assets/:id` | Update asset |
| DELETE | `/cmdb/assets/:id` | Remove asset |
| GET | `/cmdb/config-items` | List configuration items |
| POST | `/cmdb/config-items` | `{ assetId, status, location? }` |
| POST | `/cmdb/relationships` | `{ sourceId, targetId, kind }` |

### AI — `/ai`

| Method | Path | Body / notes |
|--------|------|--------------|
| POST | `/ai/classify` | `{ text }` → `{ category, severity?, confidence? }` |

The provider is chosen in [`ai/factory.ts`](./apps/api/src/ai/factory.ts):

- `AI_PROVIDER=ollama` (default) → [`OllamaProvider`](./apps/api/src/ai/ollama.provider.ts)
  calls `OLLAMA_URL` (default `http://localhost:11434`) using model `llama3:8b`.
- `AI_PROVIDER=openai` → [`OpenAIProvider`](./apps/api/src/ai/openai.provider.ts)
  calls `gpt-4o-mini` with `OPENAI_API_KEY`.

Both prompt the model for a JSON object (`category`, `severity`, `confidence`)
and fall back to `{ category: "Other", confidence: 0 }` if parsing fails.

---

## Running the API locally

> **Path warning (Windows):** the original workspace folder contains `&` and
> spaces (`AI-Powered IT Service Management & Incident Resolution Platform`).
> npm runs scripts through `cmd.exe`, where `&` is a command separator; the
> captured `build.log` shows this breaking the `tsc` shim
> (`'Incident' is not recognized as an internal or external command` and a
> mis-resolved `…\htdocs\typescript\bin\tsc`). **Copy this snapshot to a path
> without `&` (for example `C:\dev\itsm-prototype`) before installing/building.**

```bash
cd apps/api
npm install

# Optional: persist data to a file (the directory must exist).
# Without this, SQLite runs in-memory and data is lost on restart.
export SQLITE_DB_PATH=./data/itsm.db          # PowerShell: $env:SQLITE_DB_PATH="./data/itsm.db"
export JWT_SECRET="replace-with-a-strong-secret"
export AI_PROVIDER=ollama                      # or: openai
export OLLAMA_URL=http://localhost:11434       # for Ollama
# export OPENAI_API_KEY=sk-...                 # required if AI_PROVIDER=openai

npm run dev        # ts-node src/main.ts
# or: npm run build && npm start
```

Then open <http://localhost:3001/api-docs>.

For Ollama classification, install/run Ollama and pull the model once:

```bash
ollama pull llama3:8b
ollama serve
```

### Environment variables used by this prototype

| Variable | Default | Purpose |
|----------|---------|---------|
| `SQLITE_DB_PATH` | `:memory:` | SQLite file path; create the parent directory first |
| `JWT_SECRET` | `your-secret-key` (dev fallback) | Signs access/refresh tokens — set a strong value |
| `AI_PROVIDER` | `ollama` | `ollama` or `openai` |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama base URL |
| `OPENAI_API_KEY` | _(empty)_ | Required for the OpenAI provider |

> `main.ts` currently hard-codes the listen port (`3001`); it does not read
> `PORT`.

---

## Current limitations / known issues

This spike was captured mid-development and is **not guaranteed to boot
unchanged**. The following were observed in the source:

1. **Build path issue** — the last `npm run build` in the original folder failed
   because of the `&`/spaces in the path (see the warning above).
2. **Port mismatch** — the app listens on **3001**, while
   [`apps/api/Dockerfile`](./apps/api/Dockerfile) exposes `3000` and the root
   [`docker-compose.yml`](./docker-compose.yml) maps `3000:3000`. Align these
   before containerising.
3. **AI provider not initialised** — `factory.getProvider()` requires
   `initProvider()`, but neither `AiModule` nor `main.ts` calls it, so
   `POST /ai/classify` will throw *"AI provider not initialized"* until an
   `onModuleInit`/factory setup calls `initProvider()`.
4. **Dependency-injection wiring to verify** — `SQLiteService` is registered in
   the root `AppModule`, injected by `AuthService` (whose `AuthModule` does not
   explicitly import/provide it), while `IncidentService` and `CmdbService`
   instantiate it manually with `new SQLiteService()`. Consolidating
   `SQLiteService` into a shared/global module is the clean fix.
5. **Two data definitions** — runtime SQLite schema vs. the unused Prisma
   schema (which also uses PostgreSQL-only `String[]`).
6. **Compose is not aligned with the app** — the root compose file provisions
   PostgreSQL, Redis and Keycloak, but this API uses SQLite and does not connect
   to them; it also lacks a `SQLITE_DB_PATH` volume. Treat it as a starting
   point, not a working dependency map.
7. **Web app is a scaffold** — [`apps/web`](./apps/web) contains only
   `package.json` and a Dockerfile; there is no `src/`, `index.html` or
   `tsconfig.json`, so its build will fail.
8. **No `test` script** — `ai/factory.test.ts` and `ai/ai.controller.spec.ts`
   exist and Jest/ts-jest are dev dependencies, but `apps/api/package.json`
   defines no `test` script yet.
9. **Dev-only JWT fallback** — a hard-coded `'your-secret-key'` fallback remains
   in `auth`; replace via `JWT_SECRET` and remove the fallback before any
   non-local use.

### Suggested next steps to make it fully runnable

1. Move/copy to a path without `&` and spaces; run `npm install` in `apps/api`.
2. Add `initProvider()` to an `AiModule` `onModuleInit` (or a provider factory).
3. Create a global `DatabaseModule` that provides/exports `SQLiteService`;
   inject it into all services instead of `new`-ing it.
4. Align the port across `main.ts`, the Dockerfile and Compose; add a SQLite
   data volume and `SQLITE_DB_PATH`.
5. Add a `test` script and run the existing Jest specs.
6. Either scaffold the React app under `apps/web` or remove it from the
   workspace until it exists.
7. Replace the unused Prisma schema with real migrations, or remove it to avoid
   confusion.

---

## Relationship to `main`

| | This branch (`prototype/sqlite-ai-provider-2026-12-30`) | `main` |
|---|---|---|
| Database | Embedded SQLite (`better-sqlite3`) | PostgreSQL 15 + TypeORM migrations + RLS |
| AI | In-process provider factory (OpenAI/Ollama) | Separate FastAPI microservice + NestJS client/circuit breaker |
| Modules | Incident, minimal CMDB, Auth, AI classify | 12+ ITSM domains, analytics, notifications, SLA, KB, catalog, etc. |
| Frontend | Package/Docker scaffold only | Full React + Vite + Tailwind app with tests/E2E |
| Infra | One exploratory Compose file | Docker, Compose prod, Kubernetes, CI/CD, Prometheus/Grafana/Loki/Jaeger |
| Docs | 3 audit reports | 75 documents + audits + indexes |

The audit reports in this branch's [`docs/`](./docs) are the same files now
published on `main` in
[`docs/08-audit/agent-audit-2026-12-30/`](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/tree/main/docs/08-audit/agent-audit-2026-12-30).

---

*Part of the MIT-licensed
[AI-Powered ITSM Platform](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform).*
