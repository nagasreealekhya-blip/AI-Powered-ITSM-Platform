# Development Progress — ResolveIQ

**Rebuild date:** 2026-12-31
**Baseline:** a ~25-file NestJS prototype + empty `apps/web` (the legacy audit docs described components not present on disk).
**Result:** a complete, buildable, runnable and browser-verified ITSM platform.

---

## Phase status

| Phase | Scope | Status | Evidence |
|---|---|---|---|
| 0 | Environment unblock (`&` path junction), clean workspace, dependency install, DB | ✅ Done | `C:\dev\resolveiq` junction; `npm install` 757 pkgs; Prisma DB created |
| 1 | Kernel: config, Prisma, guards, RBAC, auth, users, audit, outbox | ✅ Done | API boots; `/health` up; login/refresh/me; 401/403 verified |
| 2 | Incidents + SLA + catalog/requests backend | ✅ Done | Incident lifecycle + comments + SLA scanner; smoke tests |
| 3 | Problems, changes, KB, CMDB, notifications, workflow, reports, admin resources | ✅ Done | ~40 generic resources via registry; seeded data |
| 4 | AI platform (9 features, local engine + Ollama/OpenAI, RAG) | ✅ Done | `/ai/*` verified; provider fallback; `AiInteraction` logging |
| 5 | Frontend shell, auth, dashboard | ✅ Done | E2E + screenshot `01-dashboard.png` |
| 6 | All module pages + incident detail + copilot | ✅ Done | 11 routes + Kanban + copilot screenshots; E2E green |
| 7 | Realtime, uploads, polish | ✅ Done | Socket.IO gateway, multipart attachments, toasts, dark mode, responsive |
| 8 | Testing & quality gates | ✅ Done | 15 API + 3 web unit tests; 24/24 API smoke; 8/8 Playwright (2 E2E + 6 a11y); axe WCAG audit 0 violations; load-test baseline; CI green |
| 9 | Docs, Docker, release | ✅ Done | 18 docs (incl. accessibility + performance reports), Compose + monorepo Dockerfiles + Nginx, screenshots |

## Verification record

- `npm run build` (shared → API → Web): **passing**.
- **Unit tests: 15/15 API (Jest, 4 suites) + 3/3 Web (Vitest)**.
- API smoke (`scripts/smoke-test.mjs`): **24/24 passing**.
- Playwright E2E (`apps/web/e2e/app.spec.ts`): **2/2 passing** — full 11-module walkthrough + UI incident creation.
- Playwright accessibility gate (`apps/web/e2e/a11y.spec.ts`): **6/6 passing** — axe-core WCAG 2.1 A/AA, zero critical/serious violations.
- Full axe-core audit (`apps/web/e2e/a11y-scan.mjs`): **0 violations across 11 pages**, 0 runtime page errors → `docs/ACCESSIBILITY.md`.
- Load benchmark (`scripts/load-test.mjs`, dev/SQLite): health 401 req/s (p95 99 ms), incident list 139 req/s (p95 274 ms), dashboard 93 req/s (p95 192 ms), AI triage 16.5 req/s (p95 678 ms), 0% errors → `docs/PERFORMANCE.md`.
- Browser runtime errors during walkthrough: **0** (`pageerror` assertion).
- Screenshots: `docs/screenshots/01..14-*.png`.
- Security: Helmet headers + global rate limiting enabled (configurable via `THROTTLE_LIMIT`/`THROTTLE_TTL`); frontend route-level code-splitting (main chunk 1.14 MB → 470 KB).
- GitHub Actions CI: both API and Web jobs **green**; repo published at <https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform>.

## What was built (counts)

- **~50** Prisma models across 13 domains.
- **~40** metadata-driven CRUD resources + **6** custom modules (auth, users, incidents, AI, analytics, notifications).
- **9** AI capabilities behind 3 providers with offline fallback.
- **12** frontend pages + a generic resource engine powering ~30 admin/process views.
- **18** documentation files (including the accessibility and performance reports) and **14** product screenshots.
- **8** Playwright tests (walkthrough, UI incident lifecycle, 6 axe-core accessibility scans) plus a zero-dependency load-test harness.

## Key engineering decisions

1. **Metadata-driven resource engine** to deliver breadth without 40 duplicated controllers/pages.
2. **Portable Prisma schema** (SQLite dev / Postgres prod) with JSON-string columns.
3. **Deterministic local AI engine first**, LLM adapters second — demos never fail offline.
4. **Shared RBAC package** consumed by both API guards and the React UI.
5. **Junction path** (`C:\dev\resolveiq`) to neutralize the Windows `&` path issue without moving files.
6. **Verified with real browsers**, not just builds — missing-import runtime errors were caught and fixed.

## Completion & hardening pass — 2027-01-01

A second pass closed the audit findings and turned the remaining "CRUD shell" modules into executed workflows:

- **Security**: fixed the password-less user-edit 500 (explicit DTO + field allowlist); closed AI/analytics BOLA
  with a shared `IncidentAccessService`; scoped the dashboard to the caller; locked down generic resources
  (approvals, comments visibility, draft articles, watchers/relations/teams) and added self-write field
  whitelists so requesters cannot self-approve; CSV-injection neutralization; stricter `/auth` throttling;
  production JWT-secret guard; HMAC webhook signatures.
- **Real workflows**: new `WorkflowModule` condition/action engine hooked into incident + request/change writes;
  new `RequestsModule` with submit/approve/reject/fulfil/comments and a polymorphic `/approvals/:id/decide`;
  escalation execution inside the SLA scanner + `POST /sla/scan`; real KB version snapshots + history endpoint/UI;
  outbox relay now respects `availableAt`, signs payloads and only publishes after all endpoints accept;
  saved-report runner.
- **Frontend**: permission-filtered nav, `RequirePerm` route guards, permission-aware Admin tabs (with a new
  Approvals queue) and generic CRUD buttons, a new lifecycle-driven Requests page, KB version history,
  saved-report runner; fixed the notification-badge accessible-name and a contrast issue.
- **Verification (re-run locally)**: API `tsc` clean; web `tsc` + production build clean; **24/24 API Jest**
  (6 suites) and **7/7 Vitest**; **44/44 smoke checks**; **8/8 Playwright** (2 E2E + 6 a11y); full 11-page
  axe scan **0 violations**.

### Hardening pass 2 — same day

- Collision-safe business numbers with unique-constraint retry for incidents and generic numbered resources.
- Production 5xx responses no longer leak raw internal/Prisma messages (full detail stays in server logs).
- Added **14 API unit tests** (incident access scope, request lifecycle, resource authorization/self-write) and
  **2 RBAC Playwright tests** (end-user nav/route guards vs admin approval queue).
- **Final verification (Pass 2)**: **38/38 API Jest (9 suites)**, **7/7 Vitest**, **44/44 smoke**, **10/10 Playwright**
  (2 walkthrough + 2 RBAC + 6 a11y), 11-page axe scan **0 violations**; CI green on the pushed commit.

### Pass 3 — migrations + TOTP MFA

- Added the first committed **Prisma baseline migration** (`20270101000000_init`, SQLite), verified with
  `migrate deploy` + seed on a fresh database; CI now runs `prisma migrate deploy` in both jobs.
- Implemented dependency-free **RFC 6238 TOTP MFA**: `auth/totp.ts` (+spec), `mfa/setup|enable|disable`
  endpoints, login challenge (`{ mfaRequired: true }`), auth-store/Login code step, and a Profile MFA card.
- Smoke suite gained a 7-check MFA lifecycle (setup → enable → challenged login → valid/invalid code → disable).
- **Final verification (Pass 3)**: **42/42 API Jest (10 suites)**, **7/7 Vitest**, **51/51 smoke**,
  **10/10 Playwright**, 11-page axe scan **0 violations**.

### Pass 4 — SMTP email delivery

- Added `notifications/email.service.ts`: nodemailer transport driven by `SMTP_*` / `EMAIL_FROM` /
  `EMAIL_NOTIFICATIONS_ENABLED`, with a safe in-memory JSON transport fallback when `SMTP_HOST` is unset.
- `NotificationsService.create()` now sends a best-effort email alongside the in-app + Socket.IO notification,
  honoring the user's `emailEnabled` preference and skipping inactive/deleted accounts.
- Added 3 Jest tests for the email service (success, missing recipient, transport failure).
- **Verification (Pass 4)**: **45/45 API Jest (11 suites)**, 7/7 Vitest, web + API TypeScript builds clean.

### Pass 4 (continued) — upload security, email test endpoint, mobile a11y

- **Attachment upload security**: extension/MIME allowlist (`common/upload.validation.ts`) rejects executables
  and scripts with a 400; downloads send `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
- **Admin email test endpoint**: `POST /notifications/email-test` (`NOTIFICATION_MANAGE`) verifies the
  configured transport and reports `delivered`/`transport`.
- **Mobile accessibility gate**: `a11y-mobile.spec.ts` runs the axe WCAG 2.1 A/AA scan on Dashboard, Incidents,
  Catalog and Knowledge at 390×844.
- **Verification (Pass 4 final)**: **45/45 API Jest (11 suites)**, **7/7 Vitest**, **54/54 smoke checks**
  (+3: .txt accepted, .exe rejected, email test), **14/14 Playwright** (2 walkthrough + 2 RBAC + 6 desktop a11y
  + 4 mobile a11y) — all green locally and in CI.

### Pass 5 — MFA hardening

- **Recovery codes**: 10 single-use codes issued at MFA enrollment (only SHA-256 hashes stored in the new
  `User.mfaRecoveryCodes` column); login and disable accept a TOTP code or a recovery code; a used code is
  consumed and replay is rejected. Profile UI shows the codes once with copy-to-clipboard.
- **Secrets encrypted at rest**: TOTP secrets are stored AES-256-GCM encrypted (`MFA_ENCRYPTION_KEY`, derived
  from the JWT secret for zero-config dev); legacy plaintext values still verify; tampered ciphertext fails
  closed. Covered by `mfa-crypto.spec.ts` (7 tests).
- Second committed Prisma migration `20270101020000_mfa_recovery` (verified `migrate deploy` on a fresh DB);
  CI applies it in both jobs.
- **Verification (Pass 5)**: **52/52 API Jest (12 suites)**, **7/7 Vitest**, **56/56 smoke checks**
  (+2: recovery-code login accepted, replay rejected), **14/14 Playwright** — green locally and in CI.

### Pass 6 — expanded service-level unit coverage

- Added Jest service specs for **incidents** (create/SLA dates/outbox/workflow hooks, list scoping and filters,
  validated transitions, field-level update restrictions, internal-note authorization, soft delete),
  **SLA** (policy resolution, business-hours due dates, response/resolution breach scanning, dedupe, escalations),
  **analytics** (row-scoped dashboard queries, CSV formula-injection neutralization, saved-report execution) and
  **users** (password hashing, duplicate-email conflict, soft delete).
- Expanded the **resources** spec with query-builder scoping/filter/search/pagination, collision-safe business
  number retry and soft-delete coverage.
- **Verification (Pass 6)**: **85/85 API Jest (16 suites)**, **7/7 Vitest** — all green locally.

## Suggested next sprint

- Extend Jest service-level coverage to auth flows, notifications/outbox relay and AI orchestration toward the 70% target.
- Add a PostgreSQL-specific migration history for production Postgres (the committed baseline is SQLite).
- Add PostgreSQL RLS policies and a pgvector-backed semantic retrieval upgrade for the RAG assistant.
- Wire S3/MinIO attachment storage behind environment configuration; encrypt MFA secrets at rest; move SLA scan, email delivery and outbox relay into BullMQ workers.
- Re-run the load harness against a PostgreSQL/Redis staging deployment and add a distributed k6/Artillery scenario if needed; publish Docker images and deploy the Compose stack to a VPS.
- Harden MFA with encrypted-at-rest secrets, recovery codes and optional WebAuthn.
- Extend the axe-core gate to the remaining routes at mobile width and add keyboard-only interaction tests.
