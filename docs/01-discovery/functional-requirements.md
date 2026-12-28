# Functional Requirements — Enterprise AI-Powered ITSM Platform

Requirement ID format: `FR-<module>-<NN>`. Module codes: INC (Incident), PRO (Problem), CHG (Change), SVC (Service Catalog), SLA (SLA), KB (Knowledge Base), AI (AI/ML), AUTH (Auth/RBAC), ANA (Analytics), NOT (Notifications), SYS (System).

## 1. Authentication & Authorization (AUTH)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| AUTH-01 | User registration with email verification | P0 | User can register; email verification required before login; unverified users cannot access platform |
| AUTH-02 | Login with email + password + MFA (TOTP) | P0 | Login authenticates against hashed passwords; MFA enforced for admin/manager roles; backup codes provided |
| AUTH-03 | Role-Based Access Control (RBAC) | P0 | Five roles: Admin, Manager, Technician, Requester, Viewer; role determines module and action access |
| AUTH-04 | Fine-grained permissions | P0 | Permissions: create, read, update, delete, assign, escalate, approve on each resource type |
| AUTH-05 | Session management | P0 | JWT access + refresh tokens; token expiration; revocation on logout/password change; secure HttpOnly cookies |
| AUTH-06 | Password policy | P1 | Min 12 chars, complexity rules, breach-password check, max 3 failed attempts lockout (15 min) |
| AUTH-07 | Audit log of auth events | P0 | Login, logout, MFA, password change, permission change all logged with user, IP, timestamp |
| AUTH-08 | SAML/OIDC SSO support | P1 | Enterprise SSO via SAML 2.0 or OIDC; just-in-time user provisioning |

## 2. Incident Management (INC)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| INC-01 | Create incident ticket | P0 | End user or agent creates ticket with title, description, category, priority, attachment; ticket auto-numbered (INC-####) |
| INC-02 | AI auto-triagе on creation | P0 | On create, AI suggests category, priority, and assignee with confidence score; agent can accept/adjust |
| INC-03 | View incident list & details | P0 | Filterable, sortable, paginated ticket list; detail view shows full history, comments, attachments, SLA status |
| INC-04 | Assign & reassign ticket | P0 | Agent/manager assigns ticket to technician; reassignment logs reason; assignee notified |
| INC-05 | Add comments & internal notes | P0 | Public comments (visible to requester) and internal notes (agent-only); rich text support |
| INC-06 | Attach files | P1 | Upload files (max 25MB), virus scan, store in secure object storage, link to ticket |
| INC-07 | Update ticket status | P0 | Status lifecycle: New → Assigned → In Progress → Pending User → Resolved → Closed; can Reopen from Resolved |
| INC-08 | Change priority & category | P1 | Manager/technician can change priority/category; change recorded in audit log |
| INC-09 | SLA tracking per incident | P0 | SLA clock starts at creation, pauses during Pending User, breaches trigger escalation |
| INC-10 | Similar incident recommendation | P1 | AI surfaces top 5 similar past incidents with resolutions when viewing a ticket |
| INC-11 | Link incident to problem/change | P1 | Ticket can be linked to a problem record and/or change request |
| INC-12 | Bulk actions | P2 | Bulk close, bulk assign, bulk update priority for selected tickets |

## 3. Problem Management (PRO)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| PRO-01 | Create problem record | P1 | Problem created from incident(s); fields: title, description, root cause, workaround, status |
| PRO-02 | Link incidents to problem | P1 | One or more incidents linked to a problem; problem dashboard shows linked incident count |
| PRO-03 | Root cause analysis workflow | P1 | Document root cause, contributing factors, corrective actions; status: Open → Investigating → Known Error → Closed |
| PRO-04 | Known error record | P1 | Convert problem to known error with workaround; link to KB article |
| PRO-05 | Problem dashboard | P1 | List of open problems, trend, linked incidents, aging |

## 4. Change Management (CHG)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| CHG-01 | Create change request | P1 | Fields: title, description, type (standard/normal/emergency), risk, impact, rollback plan, scheduling |
| CHG-02 | Approval workflow | P1 | Change requires approval from change manager + CAB (configurable); approval/rejection with comments |
| CHG-03 | Change calendar | P2 | View approved changes on calendar to avoid conflicts |
| CHG-04 | Post-implementation review | P2 | After change, record success/failure, lessons learned, actual vs planned dates |

## 5. Service Catalog & Service Requests (SVC)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| SVC-01 | Service catalog | P1 | Catalog of services (e.g., laptop request, access request) with description, category, cost center, fulfillment group |
| SVC-02 | Submit service request | P1 | User selects service, fills dynamic form, submits; creates request ticket routed to fulfillment group |
| SVC-03 | Request approval | P1 | Service requests can require manager approval before fulfillment |
| SVC-04 | Request tracking | P1 | Requester views status of their service requests |

## 6. SLA Management (SLA)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| SLA-01 | Define SLA policies | P0 | SLA per priority + category: response time, resolution time, business hours only option |
| SLA-02 | SLA clock & breach detection | P0 | Clock starts on ticket creation, pauses/resumes per status; breach predicted at 80% of SLA |
| SLA-03 | SLA breach escalation | P0 | On breach, auto-escalate to manager; notification to assignee + manager |
| SLA-04 | SLA dashboard | P0 | Breach rate, SLA compliance %, average time to respond/resolve by priority |
| SLA-05 | SLA pause on Pending User | P0 | SLA clock pauses when ticket waiting on user, resumes on user reply |

## 7. Knowledge Base (KB)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| KB-01 | Create KB article | P1 | Article: title, content, category, tags, author, status (Draft/Published/Archived) |
| KB-02 | AI-assisted article generation | P1 | AI drafts KB article from resolved incident resolution notes; agent reviews/publishes |
| KB-03 | Search KB | P1 | Full-text + semantic search; filters by category, tags; relevance ranking |
| KB-04 | Article feedback | P2 | Users rate articles helpful/not helpful; feedback informs AI ranking |
| KB-05 | Article versioning | P2 | Track article versions, publish/unpublish |

## 8. AI Capabilities (AI)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| AI-01 | Auto-categorization | P0 | AI predicts category from ticket text; confidence ≥ 0.7 for auto-accept, else suggest |
| AI-02 | Auto-prioritization | P0 | AI predicts priority from text + historical patterns; confidence score shown |
| AI-03 | Smart assignment | P0 | AI recommends assignee based on skill, workload, historical performance; confidence score |
| AI-04 | AI chatbot (first-line support) | P0 | Chatbot answers common IT questions from KB; escalates to ticket if unresolved; conversation logged |
| AI-05 | Sentiment analysis | P1 | Analyze ticket/comment sentiment (positive/neutral/negative); flag negative for manager review |
| AI-06 | Incident prediction | P1 | AI predicts incident probability per service/category for next 24h; dashboard widget |
| AI-07 | Anomaly detection | P1 | Detect unusual ticket volume spikes per category; alert service desk manager |
| AI-08 | AI evaluation harness | P0 | Offline evaluation of AI models: precision, recall, F1, accuracy logged; human review of low-confidence predictions |
| AI-09 | Confidence thresholds | P0 | Configurable per model; predictions below threshold require human confirmation |

## 9. Analytics & Reporting (ANA)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| ANA-01 | Executive dashboard | P1 | Ticket volume by priority/category, SLA compliance, MTTR, open vs closed trend |
| ANA-02 | Agent performance | P1 | Tickets resolved, avg resolution time, reopen rate, SLA met per agent |
| ANA-03 | Custom reports | P2 | Save and export reports (CSV/PDF) |
| ANA-04 | Scheduled reports | P2 | Email reports on schedule (daily/weekly/monthly) |

## 10. Notifications (NOT)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| NOT-01 | Email notifications | P0 | Ticket assigned, comment added, status changed, SLA breach, mention (@user) |
| NOT-02 | In-app notifications | P1 | Real-time notification bell; unread count; mark as read |
| NOT-03 | Notification preferences | P1 | User toggles email vs in-app per notification type |
| NOT-04 | Escalation notifications | P0 | On SLA breach, notify assignee + manager + service desk manager |

## 11. System & Administration (SYS)

| ID | Requirement | Priority | Acceptance Criteria |
|----|-------------|----------|---------------------|
| SYS-01 | Health check endpoint | P0 | `GET /health` returns DB, cache, AI service status; used by load balancer |
| SYS-02 | API rate limiting | P0 | Per-IP and per-user rate limits; 429 response with retry-after |
| SYS-03 | API versioning | P0 | `/api/v1/` prefix; deprecated versions sunset with notice |
| SYS-04 | System configuration | P1 | Admin UI for SLA settings, AI thresholds, email SMTP, feature flags |
| SYS-05 | Data export (GDPR) | P1 | User can export their data; admin can anonymize/delete user data |
| SYS-06 | Multi-tenancy (data isolation) | P1 | Tenant ID on all records; queries scoped to tenant; no cross-tenant data leakage |

---

## Requirement Traceability to Problem Statements

| Problem ID | Functional Requirements |
|------------|------------------------|
| PS-01 Manual triage | AI-01, AI-02, AI-03, INC-02, INC-04 |
| PS-02 No prediction | AI-06, AI-07, ANA-01 |
| PS-03 Knowledge trapped | KB-01, KB-02, KB-03, KB-04, INC-10 |
| PS-04 No self-service | AI-04, SVC-01, SVC-02, SVC-03, SVC-04 |
| PS-05 SLA breach-prone | SLA-01, SLA-02, SLA-03, SLA-04, SLA-05, NOT-04 |
| PS-06 No audit/RBAC | AUTH-03, AUTH-04, AUTH-05, AUTH-07, SYS-06 |
| PS-07 No observability/CD | SYS-01, SYS-02, SYS-03 |
