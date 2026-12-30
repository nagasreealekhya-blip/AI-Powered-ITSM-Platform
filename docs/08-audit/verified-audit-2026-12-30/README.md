# ResolveIQ Enterprise — Verified Read-Only Engineering Audit

**Date:** 2026-12-30
**Repository:** `C:\xampp\htdocs\AI-Powered IT Service Management & Incident Resolution Platform`
**Branch audited:** `main` @ `034369c` (31 commits, all dated 2026-12-30)
**Audit type:** Read-only. No source files, dependencies, migrations, or Git state were changed.
**Output:** This directory only (`docs/08-audit/verified-audit-2026-12-30/`).

---

## Executive verdict

**NOT PRODUCTION-READY — release gate FAILED.**

The architecture (NestJS modular monolith + FastAPI AI service + React frontend) is a sound
foundation and should NOT be rewritten. However, this audit found **release-blocking defects in
authentication, tenant isolation, database migrations, container builds, and CI/CD** that make
the current application non-functional end-to-end and unsafe to deploy.

Most important verified facts:

1. **The API cannot authenticate browser sessions correctly.** `JwtStrategy` reads only
   `Authorization: Bearer` headers while the frontend only sends HttpOnly cookies. Even with a
   bearer token, `validate()` drops `tenantId` and `permissions`, so permission-guarded routes
   return 403 and tenant-scoped services receive `undefined`.
2. **No PostgreSQL Row-Level Security exists.** Zero RLS statements/policies in either migration;
   no request-scoped tenant DB context. Service reads/writes (`incidents.service.ts` `findOne`,
   `update`, `addComment`) fetch by `id` only, allowing cross-tenant IDOR.
3. **Local/Compose startup is broken.** `validation.ts` requires `DATABASE_USER`,
   `DATABASE_PASSWORD`, `DATABASE_NAME`, `DATABASE_URL`, but `docker-compose.yml` supplies only
   `DATABASE_URL`; `.env.example` uses `DB_*` names; `configuration.ts` reads `DATABASE_*`.
4. **Migrations cannot run via the documented command.** `migration:run` invokes
   `npx typeorm migration:run` with no `-d <dataSource>`; TypeORM exits with `-d` required.
5. **Container builds are broken or unverified.** AI Dockerfile has `adduser --geos` typo, copies
   `apps/ai/` into `/app/app` (breaking `app.main:app`), and points `PATH` at `/root/.local/bin`
   for a non-root user. Web Dockerfile uses Node 18 for Vite 8 and sets a non-existent `appuser`.
   Nginx `proxy_pass http://api:3000/;` strips `/api/`, routing `/api/v1/...` to `/v1/...`.
6. **CI/CD is unsafe and internally inconsistent.** CD workflows run on `main` push without
   depending on CI; production "approval" is an `echo`; AI/Web images are built using the API
   image's metadata tags; staging deploys to namespace `itsm` then checks rollout in `itsm-staging`.
7. **AI claims exceed implementation.** LLM defaults to disabled with no key; training uses
   synthetic data for `tenant-1`/`tenant-2` only; there is no vector store/RAG, no persisted
   evaluation results, no prompt-injection defense, and the AI service has no authentication.
8. **Fresh security scan:** `apps/api` has **106** npm advisories (15 high, 91 moderate; 68 total
   in production deps: 14 high, 54 moderate). `apps/web` has **6** high advisories (all dev-only;
   production dependency audit = 0).
9. **Verified test run:** backend unit tests **260/260 passed** (28 suites); frontend unit tests
   **24/24 passed** (6 files); AI pytest **could not collect** (missing `sentence_transformers` in
   the local Python 3.15 environment). Integration/E2E/coverage were NOT run (read-only rule).
10. **Published evidence is contradicted by reality.** `docs/06-security/security-scan-report.md`
    claims 0 vulnerabilities and DB-level RLS; `scripts/load/load-test-report.md` claims PASS with
    sample output; `docs/08-audit/audit-report.md` claims 10.0/10 PASSED — all unsupported.

**Honest verified score: 2.5 / 10** (see `14-quality-scorecard.md`).

---

## Deliverables produced

| # | Deliverable | File |
|---|-------------|------|
| 1 | Complete repository inventory | `01-repository-inventory.md` |
| 2 | Architecture assessment | `02-architecture-assessment.md` |
| 3 | File-level defect register | `03-defect-register.md` |
| 4 | Security vulnerability register | `04-security-vulnerability-register.md` |
| 5 | Missing feature register | `05-missing-feature-register.md` |
| 6 | Broken functionality register | `06-broken-functionality-register.md` |
| 7 | Test execution report | `07-test-execution-report.md` |
| 8 | Dependency audit report | `08-dependency-audit-report.md` |
| 9 | Database and tenant isolation report | `09-database-tenant-isolation-report.md` |
| 10 | AI implementation assessment | `10-ai-implementation-assessment.md` |
| 11 | Docker and deployment assessment | `11-docker-deployment-assessment.md` |
| 12 | UI/UX assessment | `12-ui-ux-assessment.md` |
| 13 | Prioritized implementation roadmap | `13-prioritized-roadmap.md` |
| 14 | Honest eight-category quality scorecard | `14-quality-scorecard.md` |

Existing files in `docs/08-audit/` (`audit-report.md`, `AUDIT-SUMMARY.md`, `quality-scorecard.md`,
etc.) were left untouched. Note: `audit-report.md` contradicts this verified evidence and must be
corrected or retired (see DEF-011).

---

## Commands executed (evidence basis)

All commands were read-only or test-only. No files were edited except the new audit docs.

| Check | Command | Result |
|---|---|---|
| Git state | `git status -sb`, `git log --oneline` | `main` @ `034369c`, 31 commits; pre-existing unstaged change in `apps/api/package-lock.json`; branch `w0-engineering-foundation` at same commit |
| API type-check | `node node_modules/typescript/bin/tsc --noEmit` (apps/api) | PASS (exit 0) |
| Web type-check | `node node_modules/typescript/bin/tsc --noEmit` (apps/web) | FAIL (exit 2, 5 errors in 3 files) |
| API unit tests | `jest --testPathPattern=unit --coverage=false` | PASS: 28 suites, 260 tests |
| Web unit tests | `vitest run` | PASS: 6 files, 24 tests |
| AI tests | `python -m pytest tests -q` | COLLECTION ERROR: missing `sentence_transformers` (6 test files) |
| API lint | `eslint src --ext .ts` | FAIL: 1018 errors (CRLF/prettier), 49 warnings |
| Web lint | `eslint src --ext .ts,.tsx` | FAIL: 6434 errors (CRLF/prettier), 74 warnings |
| API audit | `npm audit --json` / `npm audit --omit=dev --json` | 106 total (15 high, 91 moderate) / prod 68 (14 high, 54 moderate) |
| Web audit | `npm audit --json` / `npm audit --omit=dev --json` | 6 high (dev) / prod 0 |
| Migrations CLI | `node node_modules/typeorm/cli.js migration:show` | FAIL: `-d, --dataSource ... [required]` |
| RLS scan | grep `ROW LEVEL SECURITY|CREATE POLICY|ENABLE RLS|FORCE ROW|set_config` in migrations/src | 0 real matches (only `policy_id` column) |
| Runtime inventory | `docker ps`; TCP checks 5432/6379/5672/3000/8000/5173 | Docker daemon not running; only port 5432 open |

Environment: Windows, Node v24.18.0, npm 11.16.0, Python 3.15.3, Docker CLI 29.10.1 (daemon stopped).

---

## Mapping to work packages

Recommended execution order remains **W0 -> W7** (see `13-prioritized-roadmap.md`). However, W0
must include the **P0 correctness blockers** found here (auth context, tenant filters, startup
env, migration data source, container build fixes), not just lint/dependency cleanup, because
without them no test can pass end-to-end.
