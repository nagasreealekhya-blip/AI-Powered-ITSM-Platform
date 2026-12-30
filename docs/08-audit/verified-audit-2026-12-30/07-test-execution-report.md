# 07 — Test Execution Report

**Rule applied:** results below are only what was actually executed on 2026-12-30 in the local
workspace. Nothing is inferred as passing.

## 1. Backend unit tests — PASS

Command (from `apps/api`):
```
node .\node_modules\jest\bin\jest.js --testPathPattern=unit --coverage=false
```
Result:
- **Test Suites: 28 passed, 28 total**
- **Tests: 260 passed, 260 total**
- Time: ~190s
- No database connection required for these unit tests (mocks used).
- Coverage was NOT measured in this run (`--coverage=false` to keep audit read-only).
- Note: unit test files are under `apps/api/src/test/unit/` (28 files). Some legacy files also
  exist in `apps/api/test/unit/` (9 files) — not executed by this pattern? Pattern `unit` matched
  28 suites total; duplicate/legacy folder must be reconciled.

## 2. Frontend unit tests — PASS

Command (from `apps/web`):
```
node .\node_modules\vitest\vitest.mjs run
```
Result:
- **Test Files: 6 passed (6)**
- **Tests: 24 passed (24)**
- Duration: ~52s
- jsdom warning about `HTMLCanvasElement.getContext()` (axe-core canvas) is non-fatal.
- Vite config warning: `__dirname` in `vitest.config.ts` unsupported by future native config loader.
- Coverage not measured in this run.

## 3. AI service tests — COLLECTION FAILURE (environment)

Command (from `apps/ai`):
```
python -m pytest tests -q
```
Result: **6 collection errors**, `ModuleNotFoundError: No module named 'sentence_transformers'`
(and sklearn/numpy missing). Python 3.15.3 is installed globally; no virtualenv exists; project
requires Python 3.11-compatible pinned deps (`requirements.txt`). This is an environment gap, not
a code verdict; tests must be run in the pinned container/venv before any claim. Also noted:
Pydantic deprecation warning `max_items` -> `max_length` in `kb_generation.py:46`.

Test files present: `test_api.py`, `test_chatbot_endpoint.py`, `test_evaluation.py`,
`test_evaluation_service.py`, `test_kb_generation.py`, `test_triage_model.py` (417 lines total).

## 4. Type checking

| Service | Command | Result |
|---|---|---|
| API | `node node_modules/typescript/bin/tsc --noEmit` | **PASS** exit 0 |
| Web | same, in `apps/web` | **FAIL** exit 2: 5 errors in 3 files (see DEF-017) |

Web errors:
```
src/pages/changes/Page.tsx(184,12): error TS2304: Cannot find name 'ShieldAlert'.
src/pages/kb/Page.tsx(57,28): error TS2304: Cannot find name 'setError'.
src/pages/kb/Page.tsx(67,28): error TS2304: Cannot find name 'setError'.
src/pages/notifications/Page.tsx(122,14): error TS2304: Cannot find name 'Card'.
src/pages/notifications/Page.tsx(162,15): error TS2304: Cannot find name 'Card'.
```

## 5. Lint / formatting

| Service | Command | Result |
|---|---|---|
| API | `node node_modules/eslint/bin/eslint.js src --ext .ts` | **FAIL** 1018 errors, 49 warnings; all errors "Delete ␍" prettier CRLF (fixable), plus `no-explicit-any` warnings |
| Web | `node node_modules/eslint/bin/eslint.js src --ext .ts,.tsx` | **FAIL** 6434 errors, 74 warnings; same CRLF class |

These are Windows line-ending artifacts; CI on Linux LF may not reproduce the prettier errors.
However CI `lint-frontend` also runs `tsc --noEmit` and will fail on DEF-017. CI also uses
`eslint --fix` for web, which should not be used as a verification check.

## 6. Not executed (and why)

| Suite | Reason | Required before claiming |
|---|---|---|
| Integration tests (`apps/api/test/integration` 9 files + `src/test/integration` 8 files) | Read-only audit; tests mutate DB and require configured Postgres (there are two duplicate suites, CI likely runs both) | Dedicated test DB + env, run `npm run test:integration`, report results |
| Playwright E2E (`apps/web/tests/e2e`: auth, ticket-lifecycle, mobile) | Requires running stack (API+web+DB+Redis etc.), which is broken | Fix stack, run 3 browser projects, produce junit/traces |
| Coverage | Read-only/no artifact regeneration | CI `--coverage`, enforce thresholds honestly (note backend threshold 70 vs roadmap 80; web 60 vs roadmap 75) |
| k6 load tests (`scripts/load/test.js`) | Requires live stack; existing report unsupported | Run against staging, archive metrics; note script relies on `ACCESS_TOKEN` bearer flow |
| AI pytest | Missing Python deps/local Python 3.15 | Install pinned requirements in venv/Docker, run with `--cov` |
| CI workflows | No GitHub run available; config defects guarantee failures | Trigger workflow on branch, attach logs |
| Docker builds/Compose | Docker daemon not running; config broken | Build all images from clean checkout; compose smoke |
| Backup/restore | No scripts/data | Implement and execute restore drill |
| Accessibility (browser axe) | Only unit-level accessibility tests passed (24 total includes some axe checks); no browser audit | Run Playwright + axe against built app |
| Security scans | Only `npm audit` executed fresh; Trivy/ZAP/Snyk/Snyk code/secret scan not available here | Run and attach reports |

## 7. Test inventory summary

- Backend unit: 28 suites / 260 tests in `apps/api/src/test/unit` (PASS). Plus empty-ish/legacy
  `apps/api/test/unit` 9 files and integration 17 files (not run).
- Web unit: 6 files / 24 tests (`accessibility.test.tsx`, `accessibility-components.test.tsx`,
  `api.test.ts`, `auth-hook.test.tsx`, `dark-mode.test.tsx`, `utils.test.ts`) (PASS).
- E2E: 3 specs, 3 browsers (chromium/firefox/webkit in `playwright.config.ts`) — not run.
- AI: 6 test files — not runnable locally.

## 8. Existing claims that must be corrected

- `REMEDIATION.md`: "API tests runtime setup broken" is outdated (unit tests now pass 260), but
  integration/E2E/coverage still unverified.
- `CHANGELOG.md`: claims "Testing & QA (10/10 Coverage)", JUnit/HTML artifacts etc. — not present
  as committed evidence; backend/web coverage not demonstrated.
- `scripts/load/load-test-report.md`: claims PASS with sample output — no artifact; treat as
  unverified/fabricated until reproduced.
- `docs/08-audit/audit-report.md`: claims "all tests verified / 10.0" — contradicted by this run.
