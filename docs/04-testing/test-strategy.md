# Testing Strategy — Enterprise AI-Powered ITSM Platform

## 1. Testing Philosophy

**Quality is built in, not tested in.** Every feature has tests at the appropriate level of the pyramid. The goal is ≥ 80% backend coverage, ≥ 80% frontend coverage, 100% of P0 acceptance criteria covered by E2E, and measurable AI accuracy.

## 2. Test Pyramid

```
        /\
       /E2E\          Playwright      (critical paths, P0 ACs)     ~10%
      /======\
     /  Integration \   Supertest/pytest (API contracts, DB)         ~20%
    /==================\
   /      Unit         \  Jest/Vitest/pytest (services, components)  ~70%
  /____________________\
```

## 3. Test Types & Scope

### 3.1 Unit Testing

| Layer | Tool | Target Coverage | What's Tested |
|-------|------|-----------------|---------------|
| Backend services | Jest | ≥ 80% | Business logic, SLA calculations, AI client, validation |
| Frontend components | Vitest + RTL | ≥ 70% | Component rendering, user interactions, form validation |
| AI models | pytest | ≥ 80% | Model inference, preprocessing, confidence scoring |
| Utilities | All | ≥ 90% | Date utils, string utils, formatters |

**Rule:** No untested business logic merges to main.

### 3.2 Integration Testing

| Scope | Tool | What's Tested |
|-------|------|---------------|
| API contracts | Supertest (NestJS) | Every endpoint: auth, validation, RBAC, status codes, error shapes |
| DB layer | Testcontainers / real PostgreSQL | Migrations, queries, RLS, transactions |
| AI service | pytest + TestClient | Triage, prediction, chatbot endpoints, fallback behavior |
| Message queue | RabbitMQ test container | Event publishing/consuming, job processing |
| Auth flow | Endpoint tests | Login, MFA, refresh, logout, lockout, session revocation |

**Rule:** Every API endpoint has at least one integration test covering success + failure paths.

### 3.3 End-to-End (E2E) Testing

| Path | Tool | Coverage |
|------|------|----------|
| Ticket lifecycle (create → assign → resolve → close) | Playwright | 100% P0 |
| User registration + login + MFA | Playwright | 100% P0 |
| AI triage suggestions displayed | Playwright | P0 |
| SLA breach notification | Playwright + backend | P1 |
| RBAC enforcement (UI hides/shows) | Playwright | P1 |
| Chatbot flow → ticket creation | Playwright | P1 |
| Admin user management | Playwright | P2 |

**Rule:** 100% of P0 acceptance criteria have automated E2E tests running against staging on every deploy.

### 3.4 Load Testing

| Tool | Scenario | Target |
|------|----------|--------|
| k6 | 500 concurrent users browsing tickets | p95 < 2s, 0% 5xx |
| k6 | Ticket creation burst (100/min) | p95 < 500ms |
| k6 | AI triage endpoint | p95 < 3s |
| k6 | Auth login spike | p95 < 1s |

**Frequency:** Every staging deploy + weekly on production (read-only safe tests).

**Acceptance:** p95 latency within targets, error rate < 1%, no memory leak over 30 min.

### 3.5 Security Testing

| Type | Tool | Frequency | Target |
|------|------|-----------|--------|
| Dependency scan | Snyk, npm audit | Every CI build | 0 critical/high |
| Container scan | Trivy | Every image build | 0 critical/high |
| SAST | eslint-security, bandit (Python) | Every PR | 0 critical/high |
| DAST | OWASP ZAP | Staging, pre-release | 0 high |
| Accessibility | axe-core | Every PR + E2E | 0 violations |

### 3.6 AI Evaluation Testing

| Test | Tool | Frequency | Target |
|------|------|-----------|--------|
| Offline model evaluation | Custom harness (pytest) | Every model change | Accuracy ≥ 85% |
| Confidence calibration | Brier score | Every model change | < 0.2 |
| Drift detection | Weekly | Production | < 5% accuracy drop |
| Bias/disparity | Custom | Per model release | < 5% disparity |

## 4. Test Data Management

- **Unit tests:** Mocked dependencies, deterministic fixtures
- **Integration/E2E:** Seeded test database (100 tickets, mixed statuses, known users)
- **Test users:** `admin@test`, `manager@test`, `tech@test`, `requester@test` (password: `TestPass123!`)
- **No production data** in test environments
- **AI eval dataset:** 500+ labeled historical tickets (versioned, stored in `apps/ai/data/eval/`)

## 5. Test Environments

| Environment | Purpose | Test Types |
|-------------|---------|------------|
| Dev (local) | Developer inner loop | Unit |
| CI | Every PR/merge | Unit, integration, lint, security scan |
| Staging | Pre-production validation | Integration, E2E, load, DAST, accessibility |
| Production | Read-only synthetic | Smoke, load (safe) |

## 6. Coverage Gates

| Gate | Threshold | Enforcement |
|------|-----------|-------------|
| Backend unit coverage | ≥ 70% | CI fails below |
| Backend target | ≥ 80% | Team goal |
| Frontend coverage | ≥ 60% | CI fails below |
| Frontend target | ≥ 80% | Team goal |
| P0 ACs with E2E | 100% | Required for release |
| AI accuracy | ≥ 85% | Required for AI feature release |

## 7. Defect Management

| Severity | Definition | SLA | Release Gate |
|----------|------------|-----|--------------|
| P1/Critical | Data loss, security breach, platform down, auth broken | Fix immediately | Blocks release |
| P2/High | Core feature broken, SLA tracking wrong, AI misfire | 24 hours | Blocks staging |
| P3/Medium | UI glitch, non-critical calc off, minor accessibility | 1 week | Does not block |
| P4/Low | Typo, cosmetic, enhancement | Next sprint | Does not block |

**Rule:** Zero P1/P2 defects at release. Release confidence requires clean defect triage.

## 8. Continuous Testing in CI/CD

```
PR opened
   │
   ├─→ Unit tests (backend + frontend + AI) ──┐
   ├─→ Integration tests (API contracts)      │
   ├─→ Lint + type-check + SAST               │
   ├─→ Security scan (deps + container)       │
   └─→ Accessibility scan (axe)               │
   │
   All pass → merge to main
   │
   ▼
Staging deploy
   │
   ├─→ Smoke tests (E2E P0 paths)
   ├─→ Load test (baseline)
   ├─→ DAST (OWASP ZAP)
   └─→ Accessibility full scan
   │
   All pass → production approval gate
   │
   ▼
Production deploy → smoke tests → monitoring validated
```

## 9. Test Reporting

- Jest/Vitest: JUnit XML + coverage HTML (published as CI artifacts)
- Playwright: HTML report + traces on failure
- k6: JSON + HTML summary
- OWASP ZAP: HTML report
- SonarQube: quality gate (coverage, bugs, vulnerabilities, code smells)
- All results linked in PR comments

---

**QA Lead:** ___________________  **Date:** __________
