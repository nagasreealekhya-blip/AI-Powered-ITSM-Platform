# Testing — ResolveIQ

The project uses layered testing: fast API smoke/E2E checks, Jest/Vitest unit tests, Playwright for browser E2E, axe-core for WCAG 2.1 A/AA accessibility scans, and a zero-dependency load harness for performance baselines.

## 1. API smoke suite (56 checks, currently passing)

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
- **end-user row scoping** (only own incidents) and **403** on audit logs/approvals
- **AI BOLA**: end users cannot use AI actions on incidents they cannot view; scoped dashboard counts
- **user-edit regression**: password-less PATCH keeps the existing password
- **workflow engine**: seeded Network rule auto-assigns team and priority
- **request lifecycle**: create → submit → lead approve → agent fulfil → comment, with 403 for end-user approval
- **knowledge versioning**, **saved-report execution**, the **manual SLA scan**, and the
  **TOTP MFA lifecycle** (setup → enable → challenged login → valid/invalid code → disable), including
  **single-use recovery codes** (valid login + reuse rejected)
- **attachment upload security**: a .txt upload is accepted and an .exe upload is rejected (400)
- **email pipeline**: the admin test endpoint delivers through the configured transport (json in dev, SMTP in prod)

## 2. Unit tests (Jest + ts-jest)

```powershell
npm run test -w @resolveiq/api
npm run test:cov -w @resolveiq/api
```

The Jest config lives in `apps/api/package.json`. Specs sit next to the code.

**Current unit coverage - 85 API tests / 16 suites + 7 web tests / 2 files, all passing:**

- `src/sla/sla-time.spec.ts` — raw + business-hours/weekend SLA math.
- `src/sla/sla.service.spec.ts` — policy resolution, business-hours due dates, response/resolution breach scanning, dedupe and escalation creation.
- `src/ai/local.engine.spec.ts` — classification, severity/priority, cosine/Jaccard similarity, runbooks.
- `src/common/pagination.spec.ts` — pagination clamping, search/sort parsing, metadata, filter cleanup.
- `src/domain.spec.ts` — shared priority matrix, incident state graph, RBAC boundaries.
- `src/workflow/workflow.engine.spec.ts` — condition operators, AND matching, JSON-array parsing.
- `src/outbox/webhook.security.spec.ts` — HMAC signing and signature verification.
- `src/incidents/incident-access.service.spec.ts` — staff/owner/assignee/watcher access and scoped where-clauses.
- `src/incidents/incidents.service.spec.ts` — incident create/SLA dates/outbox/workflow hooks, list scoping and filters, validated transitions, field-level update restrictions, internal-note authorization and soft delete.
- `src/requests/requests.service.spec.ts` — submit/approve/reject/fulfil/comment authorization and transitions.
- `src/resources/resources.service.spec.ts` — permission matrix, self-service field/owner enforcement, query-builder scoping/filtering/pagination, collision-safe number retry and soft delete.
- `src/analytics/analytics.service.spec.ts` — row-scoped dashboard queries, CSV formula-injection neutralization and saved-report execution.
- `src/users/users.service.spec.ts` — password hashing on create/update, duplicate-email conflict and soft delete.
- `src/auth/totp.spec.ts` - base32 round-trip, TOTP generation/verification and provisioning URI.
- `src/auth/mfa-crypto.spec.ts` - AES-256-GCM secret encryption round-trip/tamper, recovery-code generation,
  hashing and single-use consumption semantics.
- `src/notifications/email.service.spec.ts` — nodemailer send success, missing recipient and transport failure handling.
- `apps/web/src/lib/utils.test.ts` (Vitest) — class merging, tone maps, initials.
- `apps/web/src/lib/permissions.test.ts` (Vitest) — permission-aware nav filtering and OR permissions.

Add further `*.spec.ts` next to services; mock `PrismaService`, `NotificationsService` and providers.
Next priority targets: auth flows, notifications/outbox relay and the AI orchestration/fallback chain.

## 3. Browser E2E (Playwright + Chromium)

```powershell
# one-time browser install
npx playwright install chromium

# with API (:3001) and preview (:4173) or dev (:5173) running:
npx playwright test --config apps/web/playwright.config.ts
# target the dev server instead:
$env:E2E_BASE_URL="http://localhost:5173"; npx playwright test --config apps/web/playwright.config.ts
```

Specs - **14 Playwright tests total**:

- `apps/web/e2e/app.spec.ts`:
  1. **Full walkthrough** — logs in, visits all 11 modules, asserts key headings, opens the AI copilot,
     switches to Kanban, captures 14 screenshots into `docs/screenshots/`, and fails on any uncaught `pageerror`.
  2. **Incident lifecycle in the UI** — opens the create modal, runs AI Analyze, submits and lands on the new detail page.
- `apps/web/e2e/rbac.spec.ts` — **2 role-based-access tests**: an end user sees only self-service nav and gets
  the no-access panel on `/admin` and `/reports`; an administrator sees the Admin area and approval queue.
- `apps/web/e2e/a11y-mobile.spec.ts` — **4 mobile-viewport accessibility tests** (Dashboard, Incidents,
  Catalog, Knowledge at 390×844) running the same axe-core WCAG gate on small screens.
- `apps/web/e2e/a11y.spec.ts` — **6 accessibility tests** (Dashboard, Incidents, Incident detail, Catalog,
  Knowledge, Admin): logs in, runs axe-core with the `wcag2a`, `wcag21a`, `wcag2aa`, `wcag21aa` tags and fails
  on any critical/serious violation.

Artifacts: `apps/web/test-results/` (traces/videos on failure) and `playwright-report/`.

## 4. Accessibility (axe-core, WCAG 2.1 A/AA)

```powershell
# full 11-page audit against the dev server (writes docs/ACCESSIBILITY.md)
node apps/web/e2e/a11y-scan.mjs
# or against any URL
node apps/web/e2e/a11y-scan.mjs http://localhost:4173
```

- Scans Dashboard, Incidents, Incident detail, Catalog, Knowledge, CMDB, SLA, Reports, Admin, Notifications and Profile as administrator (1440×900).
- **Current result: 0 violations** (critical / serious / moderate / minor) and no runtime page errors — see [`ACCESSIBILITY.md`](ACCESSIBILITY.md).
- Fixes that made this pass: `aria-label` on icon-only buttons/switches/selects, `inert` chart containers marked
  `aria-hidden`, higher-contrast muted/destructive/success tokens in both themes, and keyboard-focusable
  scrollable table regions (`role="region"`, `tabIndex={0}`, `aria-label`).
- The permanent Playwright gate (`a11y.spec.ts`) runs in CI on every push/PR at the project viewport (1280×720).

## 5. Load & performance benchmark

```powershell
# API must be seeded and running with a raised rate limit for the benchmark window
$env:THROTTLE_LIMIT="100000"; npm run dev
# in another terminal:
node scripts/load-test.mjs            # optional base URL as first argument
```

`scripts/load-test.mjs` is dependency-free, logs in once, and drives concurrent request pools against health,
incident list, dashboard analytics and AI triage; it writes `docs/load-test-results.json` and
[`docs/PERFORMANCE.md`](PERFORMANCE.md).

**Baseline (dev/SQLite, 12 vCPU, Node 24, 0% errors):** health 401 req/s (p95 99 ms), incident list
139 req/s (p95 274 ms), dashboard 93 req/s (p95 192 ms), AI triage 16.5 req/s (p95 678 ms). Numbers are
from a single development machine — use them for relative regressions, not production capacity planning.
`THROTTLE_LIMIT` / `THROTTLE_TTL` (defaults 300 requests / 60 000 ms per IP) configure the global rate limiter.

## 6. Manual test checklist

- Login as each role; confirm nav items and row scope differ.
- Create incident → AI Analyze → submit → transition through states → add internal + public comments.
- Run the SLA scanner (it runs every 60 s) or call `SlaService.scanBreaches()`; verify breach rows + notifications.
- Knowledge: publish an article, ask the assistant, verify citations; generate an article draft.
- CMDB: create an asset + CI + relationship; open the dependency graph.
- Catalog: submit a request from the portal; approve it from the Requests/Approvals views.
- Webhooks: point an endpoint at a request bin, create a record, verify delivery + retry row.
- Toggle dark mode and resize to mobile (sidebar drawer).

## 7. CI

`.github/workflows/ci.yml` runs on every push to `main`/`master` and on every pull request, with two jobs:

1. **API — build, unit & smoke:** `npm ci` → build `@resolveiq/shared` → Prisma generate → build API →
   Jest unit tests -> prisma migrate deploy + seed (SQLite) -> start API -> 56 smoke checks. The API log is
   uploaded as an artifact when a step fails.
2. **Web — build, unit & E2E:** `npm ci` → Prisma generate → build all workspaces → web `tsc --noEmit`
   + Vitest → migrate deploy + seed → install Chromium → start API and `vite preview` on :4173 →
   Playwright walkthrough, RBAC **and accessibility suite (14 tests)**. On failure the Playwright report and
   server logs are uploaded as artifacts.

Both jobs are self-contained and use SQLite, so no external services or repository secrets are required.

## 8. Quality gates (recommended)

- `tsc` clean for API; web `tsc --noEmit` clean.
- Jest coverage ≥ 70% on `sla`, `incidents`, `resources`, `ai`.
- Playwright walkthrough + accessibility suite green; zero `pageerror`.
- axe-core audit: zero critical/serious violations (currently zero across all 11 pages).
- Re-run `scripts/load-test.mjs` after performance-sensitive changes and compare against `PERFORMANCE.md`.
- `npm audit` high/critical = 0; secret scanning enabled.
