# Prioritized Implementation Roadmap (read-only audit output)

**Rule:** Work packages must be done in order (W0 → W7). Do not start AI enhancements or Kubernetes expansion before release blockers are resolved. **Start with W0 only.**

## W0 — Engineering foundation (P0 release blockers)

**Goal:** Clean installation, successful builds, green tests, security reports.

1. Run fresh dependency audits (`npm audit`, `pip audit`/`safety`); record current vulnerability counts.
2. Remediate safe (non-breaking) vulnerabilities; manually upgrade breaking-change packages one at a time with testing; document accepted-risk vulns.
3. Target: 0 critical, 0 high unresolved vulnerabilities before release.
4. Fix TypeScript compilation and lint errors on api + web (`tsc --noEmit`, `eslint`, `prettier --check`).
5. Make all unit tests pass (backend + frontend + AI); achieve coverage thresholds (backend ≥80%, frontend ≥75%).
6. Fix integration-test infrastructure (DB connection, ConfigModule).
7. Establish consistent API error handling (HTTP exception filter shape).
8. Validate environment variables at startup (fail fast on missing required vars).
9. Remove insecure development defaults (no default secrets, no `guest`/default MinIO creds in prod).
10. Add automated database migration checks (up/down on empty and upgraded DB).

**Exit gate (W0):** `npm ci` clean; `tsc --noEmit` clean; lint clean; all tests green; dependency audit shows 0 critical/0 high; migrations apply on empty DB.

## W1 — Security and tenant isolation (P0)

1. PostgreSQL RLS: enable + force RLS on all tenant-owned tables; add SELECT/INSERT/UPDATE/DELETE policies.
2. Request-scoped DB context: middleware sets `SET LOCAL app.current_tenant_id` from JWT.
3. RBAC with granular permissions (existing roles/permissions; enforce at DB + app).
4. MFA + secure session management: move in-memory token stores to Redis with TTL.
5. Refresh-token rotation and revocation (already partially present).
6. Audit logging for sensitive actions (audit interceptor present; verify).
7. API rate limiting and abuse protection (differentiated limits).
8. Secure file uploads and attachment scanning (verify virus scan, MIME restrictions, randomized paths).
9. Secrets management and encryption (no default secrets; generated prod credentials).
10. OWASP security testing (SAST/DAST/deps/container).
11. Cross-tenant access-denial tests using the production DB role.

**Exit gate (W1):** Security tests pass; tenant-isolation tests pass; security scan reports show 0 critical/high or documented accepted risk.

## W2 — Complete ITSM workflows

1. Incident lifecycle (create → assign → resolve → close → reopen) with SLA clock.
2. Service requests (catalog, approvals, fulfillment, tracking).
3. Problem management (RCA, known errors, preventive actions, linking).
4. Change management (risk assessment, CAB approvals, rollback plans).
5. Asset management (inventory, ownership, lifecycle).
6. SLA management (breach prediction, timers, escalation).
7. Knowledge management (articles, search, feedback).
8. CMDB.
9. Release management.
10. Vendor management.
11. Major incident management.
12. Employee self-service portal.
13. Email-to-ticket and notification workflows.
14. Outbox pattern for reliable event publishing.
15. Idempotent background jobs; transactional workflows for ticket/approval state changes.

**Exit gate (W2):** Working end-to-end workflows with authorization, persistence, audit history, and automated tests.

## W3 — Genuine AI and RAG (P1)

1. Decide LLM story: real provider integrated + tested, OR honestly documented as rule-based scaffold.
2. Real model-provider abstraction.
3. Local model support where practical.
4. Structured model outputs; confidence thresholds.
5. Human approval for consequential actions.
6. Prompt-injection defenses.
7. Tenant-isolated retrieval (RAG).
8. AI cost and latency monitoring.
9. Versioned evaluation datasets; publish benchmark results (accuracy, precision, recall, F1, Brier < 0.2).
10. Hallucination testing for KB generation.

**Exit gate (W3):** Evaluation passes; benchmarks published; LLM story documented honestly.

## W4 — Frontend and UX

1. Enterprise responsive dashboard; role-based navigation.
2. Advanced ticket filtering and saved views.
3. Real-time notifications; global search.
4. Interactive SLA dashboards.
5. Accessible forms/components (WCAG 2.1 AA).
6. Loading, empty, error, offline states.
7. Mobile and tablet usability.
8. Consistent design system.

**Exit gate (W4):** Browser-based E2E tests pass; accessibility audit passes; responsive UI testing.

## W5 — Testing and performance

1. Unit, integration, API contract, Playwright E2E.
2. Database migration testing; mutation testing.
3. Load and stress testing (k6).
4. Multi-tenant security testing.
5. AI evaluation; backup/restore testing; failure injection and recovery.

**Exit gate (W5):** Backend ≥80% coverage, frontend ≥75%, critical workflows 100%, load tests pass, zero cross-tenant failures.

## W6 — DevOps and production readiness (P1)

1. Separate dev/test/staging/prod environments.
2. Production Docker images; `docker-compose.prod.yml`.
3. Kubernetes deployment with resource limits, PDBs, HPAs, network policies, pod security.
4. CI/CD with protected deployment gates.
5. Database backup and restoration (tested).
6. Prometheus + Grafana dashboards; centralized logging; distributed tracing.
7. Alertmanager notifications.
8. Health checks and readiness/liveness probes.
9. Deployment rollback; disaster recovery documentation.

**Exit gate (W6):** Successful staging deployment; smoke tests pass; rollback evidence; recovery drills.

## W7 — Documentation and release assurance

1. Architecture diagrams; API documentation; ADRs.
2. Security threat model.
3. Test reports; performance benchmark reports; AI evaluation report.
4. Screenshots and demo video.
5. Deployment instructions; changelog and versioned releases.
6. Known limitations; technical interview documentation.
7. Reconcile documentation inconsistencies (commit count, AI claims, deployment claims, scorecard).

**Exit gate (W7):** A reviewer can clone, configure, run, test, and independently understand the application.

## Immediate next action

Review this audit report and approve W0. Do not commit or push until changes are reviewed and approved. Create a separate Git branch for the W0 work package.
