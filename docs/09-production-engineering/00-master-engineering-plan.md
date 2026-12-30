# Master Engineering Plan - ResolveIQ Enterprise 1.0

## 1. Mission

Transform the existing AI-Powered IT Service Management & Incident Resolution Platform into a genuine enterprise-grade, production-ready ITSM platform named **ResolveIQ Enterprise 1.0**.

- Final objective: **10/10 in ALL eight engineering categories**.
- Current evidence-based baseline: **2.5 / 10** (NOT PRODUCTION-READY).
- The target is not a predetermined score. Each category must independently satisfy its acceptance criteria.
- Do not artificially increase the score. The project must earn every improvement through implementation and independently reproducible verification.

## 2. Eight categories (baseline -> target)

| # | Category | Baseline | Target |
|---|----------|----------|--------|
| 1 | Architecture & Code Organization | 4 / 10 | 10 / 10 |
| 2 | Security & Authentication | 2 / 10 | 10 / 10 |
| 3 | Database & Multi-Tenancy | 2 / 10 | 10 / 10 |
| 4 | Core Product Functionality (API, Web, Events, Files, SLA) | 3 / 10 | 10 / 10 |
| 5 | AI / ML & RAG | 2 / 10 | 10 / 10 |
| 6 | Testing & Code Quality | 3 / 10 | 10 / 10 |
| 7 | DevOps, Deployment, Observability & DR | 2 / 10 | 10 / 10 |
| 8 | Documentation & Portfolio Honesty | 2 / 10 | 10 / 10 |
| **Overall** | | **2.5 / 10** | **10 / 10** |

## 3. Twelve workstreams (dependency order)

1. **W0 - Audit reconciliation and baseline**: remove contradictory claims, establish a reproducible baseline, create a defect register.
2. **W1 - Security and authentication**: fix JWT claims, cookie/bearer consistency, refresh token hashing, MFA, RBAC, permissions, throttling and audit-log secret leakage.
3. **W2 - Database and tenant isolation**: verified PostgreSQL RLS, request-scoped tenant context, IDOR prevention, migration execution and cross-tenant security tests.
4. **W3 - Backend engineering**: fix API contracts, validation, error handling, transactions, event delivery, idempotency and service boundaries.
5. **W4 - Complete ITSM functionality**: finish incident, problem, change, request, SLA, asset, CMDB, knowledge management, service catalog and notifications.
6. **W5 - AI / ML / RAG**: real provider integrations, embeddings, vector retrieval, grounded responses, evaluation datasets, drift monitoring, bias evaluation and prompt-injection protection.
7. **W6 - Frontend engineering**: complete authentication, dashboards, ticket workflows, administration, accessibility, responsive design and frontend error handling.
8. **W7 - Automated quality assurance**: fix lint, unit, integration, E2E, API contract, security, load and regression testing; generate actual coverage reports.
9. **W8 - Infrastructure and DevOps**: repair Dockerfiles, Compose, Nginx, Kubernetes, GitHub Actions, deployment gates and rollback.
10. **W9 - Observability and disaster recovery**: metrics, structured logs, distributed tracing, alerting, backups and tested restoration.
11. **W10 - Production staging**: deploy into a real staging environment, execute smoke tests, security checks, load tests and rollback drills.
12. **W11 - Independent final assurance**: verify every acceptance criterion, publish evidence, reconcile all documentation and calculate the final score.

Critical defects that must be fixed first (not new features):

| Priority | Required correction | Proof required |
|---|---|---|
| P0 | Authentication contract | Browser login and refresh E2E |
| P0 | JWT tenant and permission claims | Token and authorization tests |
| P0 | Refresh token verification | Hash verification tests |
| P0 | Cross-tenant IDOR | Automated isolation tests |
| P0 | PostgreSQL RLS | Live database policy tests |
| P0 | API production vulnerabilities | Clean production dependency audit |
| P0 | Docker and Nginx | Successful container build and smoke test |
| P1 | Database migration | Actual migration execution |
| P1 | AI authentication | Unauthorized request rejection |
| P1 | Event delivery | Retry, persistence and idempotency tests |
| P1 | Integration and E2E | Executed CI reports |
| P1 | Backup and restoration | Successful recovery drill |

A new RLS migration file is not evidence of tenant security. A successful migration plus actual tests against separate tenants is evidence.

## 4. Execution methodology

For every workstream:

1. Read the existing implementation.
2. Identify exact root causes.
3. Create a task checklist.
4. Implement the smallest safe change.
5. Run relevant tests.
6. Run regression tests.
7. Review security impact.
8. Update documentation.
9. Generate verification evidence.
10. Report remaining blockers.

Do not silently skip failed tasks.

## 5. Safety and change control

- Never delete working functionality.
- Never overwrite environment secrets.
- Never commit credentials.
- Never execute destructive SQL without approval.
- Never run production migrations without approval.
- Never perform destructive dependency upgrades blindly.
- Never disable tests to make CI green.
- Never hide test failures.
- Never generate fabricated evidence.
- Never commit directly to main without approval.
- Never push without explicit approval.
- Preserve all unrelated user changes.

If a task requires external credentials or infrastructure, document the exact blocker and continue independent work.

## 6. Defects register

Defect, security, missing-feature and broken-functionality register: `docs/08-audit/03-defect-register.md`.

## 7. Canonical quality scorecard

Canonical verified scorecard (overall 2.5 / 10): `docs/09-production-engineering/11-quality-scorecard.md`.
This supersedes the contradictory legacy claims in `docs/08-audit/audit-report.md` and `docs/08-audit/quality-scorecard.md`.
