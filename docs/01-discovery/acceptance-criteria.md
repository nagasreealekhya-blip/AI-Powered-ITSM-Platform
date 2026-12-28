# Acceptance Criteria — Enterprise AI-Powered ITSM Platform

Format: `AC-<feature>-<NN>`. Each criterion is testable and verifiable. "Given / When / Then" style.

## A. Authentication & Access Control

| ID | Acceptance Criteria |
|----|---------------------|
| AC-AUTH-01 | Given an unverified email, when the user attempts to log in, then access is denied with "Please verify your email" message. |
| AC-AUTH-02 | Given valid credentials + valid TOTP, when an admin logs in, then a short-lived JWT and refresh token are issued. |
| AC-AUTH-03 | Given an expired access token, when the client calls a protected API, then a 401 is returned and the client uses the refresh token. |
| AC-AUTH-04 | Given a Requester role, when the user attempts to access `/api/v1/admin/*`, then a 403 Forbidden is returned. |
| AC-AUTH-05 | Given 5 failed login attempts, when a 6th attempt is made, then the account is locked for 15 minutes. |
| AC-AUTH-06 | Given a logged-in user, when they change their password, then all existing sessions/refresh tokens are revoked. |
| AC-AUTH-07 | Given any auth event (login, logout, MFA enable, password reset), when it occurs, then an immutable audit log entry is created with userId, IP, timestamp, action. |
| AC-AUTH-08 | Given MFA is enabled for a manager, when they log in, then they are challenged for TOTP before accessing the dashboard. |

## B. Incident Lifecycle

| ID | Acceptance Criteria |
|----|---------------------|
| AC-INC-01 | Given an end user, when they submit a ticket with valid fields, then a ticket is created with auto-number `INC-####`, status `New`, and SLA clock starts. |
| AC-INC-02 | Given a new ticket, when it is saved, then AI returns category, priority, and assignee suggestions each with a confidence score (0–1). |
| AC-INC-03 | Given AI suggestions below confidence threshold, when the ticket is viewed, then suggestions are marked "needs confirmation" and no auto-assignment occurs. |
| AC-INC-04 | Given a ticket in `New`, when a manager assigns it to a technician, then status becomes `Assigned`, the technician is notified, and an audit entry is recorded. |
| AC-INC-05 | Given a ticket in `In Progress`, when a technician adds a public comment, then the requester can see it; when they add an internal note, then only agents/managers can see it. |
| AC-INC-06 | Given a resolved ticket, when the requester replies, then the ticket reopens to `In Progress` and SLA clock resumes. |
| AC-INC-07 | Given a ticket past its SLA resolution time, when the breach occurs, then the assignee and manager are notified and the ticket is flagged "SLA Breached". |
| AC-INC-08 | Given a ticket with attachments, when a user uploads a file ≤ 25MB, then the file is stored, virus-scanned, and linked; files > 25MB are rejected. |

## C. AI Triage

| ID | Acceptance Criteria |
|----|---------------------|
| AC-AI-01 | Given a ticket about "email not working", when AI categorizes it, then category = "Email/Exchange" with confidence ≥ 0.7. |
| AC-AI-02 | Given 100 historical tickets with known categories, when evaluated offline, then AI categorization accuracy ≥ 90%. |
| AC-AI-03 | Given a low-confidence prediction (confidence < 0.6), when a technician views the ticket, then they must confirm or override before the ticket can progress to `In Progress`. |
| AC-AI-04 | Given the AI evaluation harness, when run, then it outputs precision, recall, F1, and accuracy per model version, stored for audit. |
| AC-AI-05 | Given similar past incidents exist, when a technician opens a ticket, then top 5 similar incidents with resolutions are displayed. |

## D. AI Chatbot

| ID | Acceptance Criteria |
|----|---------------------|
| AC-CHAT-01 | Given a user asks "How do I reset my VPN password?", when the chatbot responds, then it answers from the KB or offers to create a ticket. |
| AC-CHAT-02 | Given the chatbot cannot resolve an issue after 2 turns, when the user requests escalation, then a ticket is auto-created with the conversation transcript attached. |
| AC-CHAT-03 | Given a chatbot conversation, when it ends, then the transcript is logged and linked to the user profile. |

## E. SLA Management

| ID | Acceptance Criteria |
|----|---------------------|
| AC-SLA-01 | Given a P1 ticket, when created, then the response SLA is 1 hour and resolution SLA is 4 hours (business hours). |
| AC-SLA-02 | Given a ticket at 80% of its SLA, when the threshold is crossed, then a "SLA at risk" warning is shown and the assignee is notified. |
| AC-SLA-03 | Given a breached SLA, when the breach occurs, then the ticket is escalated to the service desk manager within 5 minutes. |
| AC-SLA-04 | Given a ticket in `Pending User`, when in that status, then the SLA clock is paused; it resumes when the user replies. |

## F. Knowledge Base

| ID | Acceptance Criteria |
|----|---------------------|
| AC-KB-01 | Given a resolved incident with resolution notes, when the agent clicks "Generate KB article", then AI drafts an article for review. |
| AC-KB-02 | Given a search query "printer offline", when searched, then relevant KB articles are ranked by relevance and displayed. |
| AC-KB-03 | Given a KB article, when a user marks it "not helpful", then the feedback is recorded and used to adjust ranking. |

## G. RBAC & Audit

| ID | Acceptance Criteria |
|----|---------------------|
| AC-RBAC-01 | Given a Viewer role, when they attempt to edit a ticket, then the edit button is hidden and the API returns 403. |
| AC-RBAC-02 | Given a Technician, when they view tickets, then they only see tickets assigned to their group (unless global view permission). |
| AC-AUD-01 | Given any field change on a ticket (status, priority, assignee, category), when saved, then an audit record captures: field, old value, new value, changedBy, changedAt. |
| AC-AUD-02 | Given audit records, when queried, then they are immutable (no edit/delete via UI/API for non-admin). |

## H. Performance

| ID | Acceptance Criteria |
|----|---------------------|
| AC-PERF-01 | Given 500 concurrent users, when they browse tickets, then p95 page load < 2 s and no 5xx errors. |
| AC-PERF-02 | Given a ticket list API call, when executed, then p95 response < 200 ms. |
| AC-PERF-03 | Given AI triage, when invoked, then p95 inference < 3 s. |

## I. Security

| ID | Acceptance Criteria |
|----|---------------------|
| AC-SEC-01 | Given the platform, when scanned with OWASP ZAP / npm audit / Snyk, then 0 critical or high vulnerabilities. |
| AC-SEC-02 | Given an API request, when it lacks a valid JWT, then 401 is returned. |
| AC-SEC-03 | Given user input, when submitted, then it is sanitized and no reflected/stored XSS executes. |
| AC-SEC-04 | Given secrets, when stored, then they exist only in environment variables / secret manager, never in git. |

## J. Observability

| ID | Acceptance Criteria |
|----|---------------------|
| AC-OPS-01 | Given `/health`, when called, then it returns 200 with dependency statuses (DB, Redis, AI service). |
| AC-OPS-02 | Given a request, when processed, then logs include correlationId and requestId for distributed tracing. |
| AC-OPS-03 | Given a 5xx error spike, when it exceeds threshold, then an alert is fired to the ops channel. |

## K. Deployment

| ID | Acceptance Criteria |
|----|---------------------|
| AC-DEP-01 | Given a push to `main`, when CI runs, then lint, unit tests, build, security scan, and container build all pass before deploy. |
| AC-DEP-02 | Given a successful staging deploy, when smoke tests run, then all critical paths pass. |
| AC-DEP-03 | Given a production deploy, when it fails health checks, then automatic rollback is triggered. |

---

## Definition of Done (DoD) — per User Story / Feature

- [ ] Code implemented per coding standards
- [ ] Unit tests written and passing (≥ 80% coverage for new code)
- [ ] Integration tests covering API contracts
- [ ] E2E test for critical path (if P0)
- [ ] Code review approved by ≥ 1 peer
- [ ] Security review (OWASP checklist) for auth/data-touching features
- [ ] Accessibility check (axe-core) for UI features
- [ ] API documented in OpenAPI spec
- [ ] Changelog entry added
- [ ] Deployed to staging and smoke-tested
- [ ] Product Owner sign-off

## Definition of Ready (DoR) — before sprint planning

- [ ] Requirement written with acceptance criteria
- [ ] Acceptance criteria are testable (Given/When/Then)
- [ ] Dependencies identified
- [ ] UX wireframe/mockup attached (for UI stories)
- [ ] AI model/input-output defined (for AI stories)
- [ ] Story sized (story points)

---

## Independent Audit Checklist (10/10 Target)

Before declaring a category "10/10", the auditor verifies:

| Category | Evidence Required |
|----------|-------------------|
| Engineering Quality | Architecture diagrams, ADRs, folder structure, coding standards, modular design |
| Production Readiness | TLS, RBAC, rate limiting, health checks, Docker, secrets management |
| Features & Functionality | End-to-end workflows demonstrated, all P0 ACs passing |
| Testing & QA | Coverage reports, E2E results, load test report, security scan report |
| UI/UX Quality | Responsive screenshots, WCAG audit, accessibility statement |
| AI Capabilities | Model evaluation metrics, confusion matrix, confidence calibration, human-in-the-loop |
| Portfolio Credibility | README, API docs, architecture doc, demo video/script |
| Release Confidence | CI/CD pipeline logs, staging deployment evidence, monitoring dashboard, alert config |
