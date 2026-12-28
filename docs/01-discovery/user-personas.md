# User Personas — Enterprise AI-Powered ITSM Platform

## Persona 1: Maya Chen — IT Service Desk Manager

| Attribute | Detail |
|-----------|--------|
| **Role** | IT Service Desk Manager |
| **Department** | IT Operations |
| **Experience** | 8+ years in ITSM, ITIL certified |
| **Goals** | Meet SLA targets, optimize agent utilization, reduce repeat incidents, improve CSAT |
| **Pain Points** | No visibility into ticket aging, manual triage is slow, recurring incidents lack root-cause tracking, SLA breaches go unnoticed until reported |
| **Key Needs** | Real-time dashboards, SLA breach alerts, auto-assignment, escalation matrix, agent performance metrics, problem → known error linkage |
| **Platform Modules Used** | Incident Management, Problem Management, SLA Dashboard, Analytics, Change Management |
| **Success Metric** | 30% reduction in mean time to resolve (MTTR), < 5% SLA breach rate |

### User Stories
- As a service desk manager, I want to view SLA breach risk by ticket so I can proactively escalate.
- As a service desk manager, I want auto-assignment based on agent skill and workload so tickets reach the right person faster.
- As a service desk manager, I want weekly trend reports on incident volume by category so I can plan staffing.

---

## Persona 2: Jordan Reyes — Senior IT Technician (L2/L3 Support)

| Attribute | Detail |
|-----------|--------|
| **Role** | Senior IT Technician |
| **Department** | Infrastructure & Operations |
| **Experience** | 5 years, networks & endpoints |
| **Goals** | Resolve tickets efficiently, collaborate with peers, document solutions, avoid duplicate work |
| **Pain Points** | Tickets arrive without context, duplicate tickets for same issue, no easy way to find past similar incidents, manual categorization is error-prone |
| **Key Needs** | AI-suggested category/priority, similar-incident recommendations, knowledge base search, internal notes, assignment escalation |
| **Platform Modules Used** | Incident Management, Knowledge Base, AI Triage, Problem Management |
| **Success Metric** | 40% faster first-touch resolution, 25% reduction in reopened tickets |

### User Stories
- As a technician, I want AI to suggest category and priority when a ticket is created so I can start working immediately.
- As a technician, I want to see similar past incidents and their resolutions so I don't reinvent the fix.
- As a technician, I want to escalate a ticket to a specialist with context so the handoff is complete.

---

## Persona 3: Samira Patel — End User / Employee

| Attribute | Detail |
|-----------|--------|
| **Role** | Employee (non-IT) |
| **Department** | Marketing |
| **Experience** | Occasional IT support requester |
| **Goals** | Get IT help quickly, check ticket status without calling, self-service for common issues |
| **Pain Points** | Doesn't know how to describe technical issues, waits on hold for status updates, repeats issue to multiple agents |
| **Key Needs** | Self-service portal, AI chatbot for common issues, ticket status tracking, simple request forms |
| **Platform Modules Used** | Self-Service Portal, AI Chatbot, Service Catalog, Ticket Status |
| **Success Metric** | 60% of common issues resolved via chatbot, < 2 min to submit a request |

### User Stories
- As an end user, I want to chat with an AI assistant for common IT issues so I get instant help.
- As an end user, I want to track my ticket status in real time so I don't have to call the help desk.
- As an end user, I want to submit a service request (e.g., new laptop) through a catalog so it's routed correctly.

---

## Persona 4: DevOps/SRE — Platform Operator

| Attribute | Detail |
|-----------|--------|
| **Role** | Site Reliability Engineer |
| **Department** | Platform Engineering |
| **Goals** | Keep platform up, scale under load, deploy safely, monitor health |
| **Pain Points** | No health endpoints, no structured logs, hard to reproduce production issues locally |
| **Key Needs** | Health checks, structured logging, distributed tracing, Docker/K8s deployment, CI/CD, alerting |
| **Platform Modules Used** | All (infrastructure concern) |
| **Success Metric** | 99.9% uptime, < 5 min MTTR for platform incidents, automated deploys |

---

## Persona 5: Alex Rivera — Security & Compliance Officer

| Attribute | Detail |
|-----------|--------|
| **Role** | Security & Compliance Officer |
| **Department** | Information Security |
| **Goals** | Enforce least-privilege access, audit all actions, protect PII, meet compliance |
| **Pain Points** | No audit trail of who changed what, over-privileged accounts, unclear data residency |
| **Key Needs** | RBAC, fine-grained permissions, audit logging, MFA, data encryption at rest/transit, OWASP compliance |
| **Platform Modules Used** | RBAC, Audit Log, all modules (security overlay) |
| **Success Metric** | 0 critical findings in security audit, 100% actions audited, MFA on 100% of admin accounts |

---

## Cross-Persona Summary Table

| Persona | Primary Channel | Frequency | Key Device |
|---------|----------------|-----------|------------|
| Maya Chen (Manager) | Web dashboard | Daily | Desktop |
| Jordan Reyes (Technician) | Web ticket queue | Continuous | Desktop |
| Samira Patel (End User) | Self-service portal / chat | As needed | Desktop + Mobile |
| DevOps/SRE | CLI + monitoring | Continuous | Terminal |
| Alex Rivera (Security) | Audit console | Weekly | Desktop |
