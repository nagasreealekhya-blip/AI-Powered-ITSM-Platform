# Test Execution Report (read-only audit)

**Status:** NO TESTS EXECUTED during this audit (read-only rule). The following is an assessment of test *presence* and *readiness*, not results.

## Backend (NestJS, Jest)

| Item | Detail |
|------|--------|
| Test runner | Jest (`ts-jest`), configured in `apps/api/package.json` |
| Unit test files | 18 spec files in `apps/api/src/test/unit/` (services, controllers, guards, filters, interceptors, middleware) |
| Integration test files | 8 spec files in `apps/api/src/test/integration/` (one per controller) |
| E2E config | `apps/api/test/jest-e2e.json` |
| Coverage threshold | 70% branches/functions/lines/statements (global) |
| Coverage artifacts | Stale `coverage/`, `lcov.info`, `clover.xml` present (not current evidence) |
| Known issues | `REMEDIATION.md`: TypeScript compilation fixed, but test runtime setup + DB connection problems remain. Tests not green. |
| CI job | `test-backend` spins up Postgres 15 + Redis 7, runs migrations, then `npm run test:unit -- --coverage --reporter=junit --reporter=html` |

**Execution status:** Not executed (read-only audit). Cannot assert pass/fail.

## Frontend (React, Vitest + Playwright)

| Item | Detail |
|------|--------|
| Unit runner | Vitest (`vitest run`), `apps/web/src/tests/unit/` (6 test files) |
| Coverage | `@vitest/coverage-v8` configured |
| E2E | Playwright (`playwright test`), `apps/web/tests/e2e/` (auth, ticket lifecycle, mobile) |
| Historical claim | `REMEDIATION.md`: "Web: 14 tests passing" (historical, not re-verified) |
| CI job | `test-frontend`: `npm ci`, then `npm run test:unit -- --coverage --reporter=junit` |

**Execution status:** Not executed (read-only audit). Cannot assert pass/fail.

## AI service (Python, pytest)

| Item | Detail |
|------|--------|
| Test runner | pytest, `apps/ai/tests/` (6 test files) |
| Test files | `test_api.py`, `test_triage_model.py`, `test_kb_generation.py`, `test_evaluation_service.py`, `test_evaluation.py`, `test_chatbot_endpoint.py` |
| Coverage | `--cov=app --cov-report=xml --cov-report=html` in CI |
| CI job | `test-ai`: `pip install -r requirements.txt`, then `pytest tests/ --cov=app` |

**Execution status:** Not executed (read-only audit). Cannot assert pass/fail.

## Quality targets (proposed, not yet met)

| Target | Proposed threshold | Current evidence |
|--------|-------------------|------------------|
| Backend coverage | ≥ 80% (roadmap suggests 70% floor) | None measured |
| Frontend coverage | ≥ 75% | None measured |
| Critical workflows | 100% E2E covered | E2E specs present, not run |
| Vulnerabilities at release | 0 critical, 0 high | 84 API + 16 web (historical) |
| Cross-tenant failures | 0 | Not tested |

## Required before W0 is complete

- [ ] Run `npm test` (backend) against real PostgreSQL; report results.
- [ ] Run `npm run test:unit` (frontend); report results.
- [ ] Run `pytest` (AI service); report results.
- [ ] Run Playwright E2E against a live stack; report results.
- [ ] Generate and commit coverage reports (or upload as CI artifacts).
- [ ] Fix any failing tests; do not skip or weaken assertions.
