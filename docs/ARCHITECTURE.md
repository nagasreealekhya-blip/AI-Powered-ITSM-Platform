# Architecture — ResolveIQ

## 1. Style and constraints

ResolveIQ is a **modular monolith** in an npm workspace:

```
apps/api    NestJS 10 + Prisma 6 (REST + WebSocket)
apps/web    React 18 + Vite 5 + Tailwind 3
packages/shared  Enums + RBAC permission matrix (single source of truth)
```

A monolith was chosen deliberately: it gives a complete, coherent ITSM domain model and is easy to run,
grade and deploy, while internal boundaries (modules, a resource registry, providers, events) keep it
ready to split into services later.

## 2. Backend layering

```
HTTP / WS
  └─ Global JwtAuthGuard → PermissionsGuard        (authentication + RBAC)
     └─ Controllers (thin: validation, params, response)
        └─ Services (business rules, transactions, orchestration)
           └─ PrismaService (Prisma client) → SQLite / PostgreSQL
Cross-cutting: AllExceptionsFilter · RequestIdMiddleware · AuditService
               OutboxService + OutboxPublisher · SlaService scanner
```

- **AuthN/AuthZ**: Passport JWT strategy; a custom global guard honors `@Public()`; the permissions guard
  reads `@RequirePermissions(...)`. Roles and ~40 permissions live in `packages/shared/permissions.ts`
  and are reused by the React UI for navigation/action visibility.
- **Tenancy**: every business row carries `tenantId` (default `tenant-default`). The generic resource
  engine always filters by the caller's tenant; owner-scoped resources additionally restrict end users.
  PostgreSQL RLS is the recommended production defense-in-depth (see `SECURITY.md`).
- **Audit**: `AuditService` writes `AuditLog` rows best-effort for auth and every generic/incident mutation.
- **Events**: state changes write an `OutboxEvent` in the same flow; `OutboxPublisher` polls pending rows,
  delivers to subscribed webhooks with exponential backoff and records `WebhookDelivery`.
- **Background work**: `SlaService` runs a 60-second breach scan (response + resolution targets,
  business-hours calendar math in `sla-time.ts`), creates `SlaBreach` rows, notifies assignees and emits events.
  Timers use `unref()` so tests/scripts can exit.

## 3. The metadata-driven resource engine

~40 ITSM entities are standard CRUD (CMDB, problems, changes, catalog, KB categories, SLA policies,
webhooks, workflow rules, reports, settings, audit, AI governance…). Instead of 40 controllers, a single
`ResourcesModule` + `resource.registry.ts` declares, per resource:

- Prisma model accessor, searchable/filterable fields, JSON columns, soft-delete flag,
- tenant/owner scoping, business-number prefixes,
- required permissions (read/create/update/delete).

`ResourcesService` builds Prisma `where`/`orderBy`/pagination, coerces query values using Prisma DMMF
field types, (de)serializes JSON columns, generates numbers (`REQ-2026-000001`), writes audit + outbox,
and returns the standard `{ data, meta }` envelope. High-value domains (incidents, AI, analytics,
notifications, auth/users) have dedicated modules with richer logic.

## 4. Incident domain

- Numbering `INC-YYYY-000001`.
- Priority derived from impact × urgency via the shared ITIL matrix (overridable).
- SLA due dates from `SlaPolicy` (category+priority → priority → default) with optional business-hours calendar.
- Status machine `INCIDENT_TRANSITIONS` in shared; illegal jumps return 400 with allowed states.
- Comments (`PUBLIC`/`INTERNAL`), attachments (multipart → local disk, access-controlled download),
  watchers, field-level history, relations and duplicate flags.
- Notifications + outbox events on assignment, comments, resolution and SLA breach.

## 5. AI architecture (summary)

See [`AI_ARCHITECTURE.md`](AI_ARCHITECTURE.md). In short: a provider interface with a deterministic
**local engine** (classification, severity heuristics, TF/cosine/Jaccard similarity, extractive summary,
lexical retrieval, runbooks), **Ollama** and **OpenAI** adapters, an ordered fallback chain, structured
output tolerance, and `AiInteraction` logging. Features are exposed under `/api/v1/ai/*`.

## 6. Frontend architecture

- **Routing**: React Router v6 with a protected `Layout` route; deep links work for every module.
- **Server state**: TanStack Query (caching, invalidation, refetch); **client state**: Zustand (auth, toasts).
- **Design system**: Tailwind + CSS-variable theming (light/dark), `components/ui.tsx` primitives,
  semantic status/priority tone maps, responsive sidebar/drawer.
- **Generic UI**: `resources/config.ts` (field schemas, options, navigation) + `ResourcePage.tsx`
  (search, filter, pagination, generated create/edit modal, JSON fields, dynamic option dropdowns, delete, CSV).
- **Rich pages**: Dashboard (Recharts), Incidents (table + Kanban + AI triage modal), Incident Detail
  (workflow, comments, files, history, AI toolkit), Knowledge (reader + Markdown editor + AI draft),
  CMDB (tables + React Flow graph), Catalog (dynamic forms), Reports, Admin (users + governance tabs),
  Notifications, Profile.
- **Realtime**: a Socket.IO client joins per-user rooms; the gateway verifies the JWT handshake.

## 7. Data

One Prisma schema (~50 models) uses only portable column types (`String`, `Int`, `Float`, `Boolean`,
`DateTime`) and stores structured values as JSON strings, so the same schema runs on SQLite (demo) and
PostgreSQL (production). See [`DATABASE_DESIGN.md`](DATABASE_DESIGN.md).

## 8. Request lifecycle (example: create comment)

```
React → POST /api/v1/incidents/:id/comments (Bearer JWT)
  → JwtAuthGuard → PermissionsGuard
  → IncidentsController → IncidentsService.addComment
      → Prisma: insert comment; maybe set firstRespondedAt
      → NotificationsService.create → DB + Socket.IO room emit
      → OutboxService.record (incident.commented)
  ← comment JSON; React Query invalidates incident detail
OutboxPublisher (5s) → webhook endpoints with backoff
```
