# Testing — ResolveIQ

The project uses layered testing: fast API smoke/E2E checks, Jest for unit tests, and Playwright for browser E2E.

## 1. API smoke suite (24 checks, currently passing)

With the API running on `:3001` and the database seeded:

```powershell
node scripts/smoke-test.mjs
```

It verifies:

- `/health` and 401 on protected routes
- admin login + permissions + `/auth/me`
- dashboard analytics shape
- incident list/detail, create → `NEW`, transition → `IN_PROGRESS`, illegal jump → 400, internal comment
- AI triage, duplicates, RAG knowledge chat, insights, copilot
- generic resources (assets, articles, problems, webhooks)
- **end-user row scoping** (only own incidents) and **403** on audit logs

## 2. Unit tests (Jest + ts-jest)

```powershell
npm run test -w @resolveiq/api
npm run test:cov -w @resolveiq/api
```

The Jest config lives in `apps/api/package.json`. Specs sit next to the code.

**Current unit coverage — 15 API tests / 4 suites + 3 web tests, all passing:**

- `src/sla/sla-time.spec.ts` — raw + business-hours/weekend SLA math.
- `src/ai/local.engine.spec.ts` — classification, severity/priority, cosine/Jaccard similarity, runbooks.
- `src/common/pagination.spec.ts` — pagination clamping, search/sort parsing, metadata, filter cleanup.
- `src/domain.spec.ts` — shared priority matrix, incident state graph, RBAC boundaries.
- `apps/web/src/lib/utils.test.ts` (Vitest) — class merging, tone maps, initials.

Add further `*.spec.ts` next to services; mock `PrismaService`, `NotificationsService` and providers.
Next priority targets: the resource registry/query builder and the incident service workflow.

## 3. Browser E2E (Playwright + Chromium)

```powershell
# one-time browser install
npx playwright install chromium

# with API (:3001) and preview (:4173) or dev (:5173) running:
npx playwright test --config apps/web/playwright.config.ts
# target the dev server instead:
$env:E2E_BASE_URL="http://localhost:5173"; npx playwright test --config apps/web/playwright.config.ts
```

Specs (`apps/web/e2e/app.spec.ts`):

1. **Full walkthrough** — logs in, visits all 11 modules, asserts key headings, opens the AI copilot,
   switches to Kanban, captures 14 screenshots into `docs/screenshots/`, and fails on any uncaught `pageerror`.
2. **Incident lifecycle in the UI** — opens the create modal, runs AI Analyze, submits and lands on the new detail page.

Artifacts: `apps/web/test-results/` (traces/videos on failure) and `playwright-report/`.

## 4. Manual test checklist

- Login as each role; confirm nav items and row scope differ.
- Create incident → AI Analyze → submit → transition through states → add internal + public comments.
- Run the SLA scanner (it runs every 60 s) or call `SlaService.scanBreaches()`; verify breach rows + notifications.
- Knowledge: publish an article, ask the assistant, verify citations; generate an article draft.
- CMDB: create an asset + CI + relationship; open the dependency graph.
- Catalog: submit a request from the portal; approve it from the Requests/Approvals views.
- Webhooks: point an endpoint at a request bin, create a record, verify delivery + retry row.
- Toggle dark mode and resize to mobile (sidebar drawer).

## 5. CI

`.github/workflows/ci.yml` runs on every push to `main`/`master` and on every pull request, with two jobs:

1. **API — build, unit & smoke:** `npm ci` → build `@resolveiq/shared` → Prisma generate → build API →
   Jest unit tests → `prisma db push` + seed (SQLite) → start API → 24 smoke checks. The API log is
   uploaded as an artifact when a step fails.
2. **Web — build, unit & E2E:** `npm ci` → Prisma generate → build all workspaces → web `tsc --noEmit`
   + Vitest → SQLite push + seed → install Chromium → start API and `vite preview` on :4173 →
   Playwright walkthrough. On failure the Playwright report and server logs are uploaded as artifacts.

Both jobs are self-contained and use SQLite, so no external services or repository secrets are required.

## 6. Quality gates (recommended)

- `tsc` clean for API; web `tsc --noEmit` clean (currently the Vite build is the enforced gate).
- Jest coverage ≥ 70% on `sla`, `incidents`, `resources`, `ai`.
- Playwright walkthrough green; zero `pageerror`.
- `npm audit` high/critical = 0; secret scanning enabled.
