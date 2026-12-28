# Demo Script — AI-Powered ITSM Platform

## 1. Demo Overview

| Field | Value |
|-------|-------|
| Duration | 10 minutes |
| Presenter | Engineering Lead |
| Audience | Stakeholders, interview panel, hiring managers |
| Environment | Staging (seed data pre-loaded) |

## 2. Demo Flow (10 Minutes)

### 0:00 — 0:30 — Introduction
- Show login page with demo credentials
- Login as `admin@acme.com` / `AdminPass123!`
- Mention MFA-enabled account (`tech2@acme.com`) for security demo
- Navigate to dashboard showing ticket metrics

### 0:30 — 2:00 — Incident Management (Core ITSM)
- Navigate to Incidents queue
- Show ticket list with pagination, filtering, search
- Click "New Ticket" and create a ticket: "Outlook not connecting since 9am"
- Observe AI triage suggestions appear (category: Email/Exchange, priority: P2, confidence: 0.85+)
- Explain human-in-the-loop: technician confirms or adjusts AI suggestions
- Assign ticket to a technician
- Update status: New → Assigned → In Progress
- Add public comment and internal note
- Upload a screenshot attachment
- Show ticket detail page with SLA countdown and AI confidence

### 2:00 — 3:30 — SLA Management
- Navigate to SLA dashboard
- Show SLA compliance percentage, breached tickets
- Run breach detection manually
- Show escalation rules (Level 1 → Manager, Level 2 → Service Desk Manager)
- Demonstrate SLA pause when ticket is PENDING_USER

### 3:30 — 5:00 — AI Capabilities
- Show AI triage on new ticket creation (real-time categorization)
- Open AI chatbot widget (bottom-right corner)
- Ask: "How do I reset my password?" — shows KB article
- Ask: "I need to speak to a human" — triggers escalation to ticket
- Navigate to Knowledge Base
- Show AI-generated article draft from a resolved ticket
- Show article feedback (helpful/not helpful)

### 5:00 — 6:30 — Extended ITSM
- **Problem Management**: Create problem from recurring incidents, link incidents, document root cause, convert to known error
- **Change Management**: Create change request, submit for approval, approve/reject, implement, complete with post-implementation review
- **Service Catalog**: Browse services (New Laptop Request, Software Installation), submit service request with dynamic form, approve/fulfill

### 6:30 — 8:00 — Analytics & Reporting
- Executive dashboard: total tickets, open tickets, SLA compliance, avg resolution
- Ticket trends chart (30-day view)
- Agent performance: tickets assigned, resolved, SLA compliance per technician
- Custom reports: export CSV of tickets by priority

### 8:00 — 9:00 — Administration
- Navigate to Admin → Users (admin only)
- Show user list, roles, MFA status, activate/deactivate
- Navigate to Admin → Roles
- Show 30+ permission matrix, role-based access control
- Show Settings page: profile, MFA setup (TOTP + QR code), notification preferences

### 9:00 — 10:00 — Observability & Security
- Show Grafana dashboards (Executive, AI, SLA)
- Show Jaeger tracing (API → AI service trace)
- Show Loki logs (structured, correlation IDs)
- Mention: JWT HttpOnly cookies, RBAC, rate limiting, security headers
- Mention: CI/CD pipeline with security scans, blue/green deployment

## 3. Demo Credentials

| Role | Email | Password | MFA |
|------|-------|----------|-----|
| Admin | admin@acme.com | AdminPass123! | No |
| Manager | manager@acme.com | ManagerPass123! | No |
| Technician | tech1@acme.com | TechPass123! | No |
| Technician (MFA) | tech2@acme.com | TechPass123! | Yes |
| Requester | requester@acme.com | RequesterPass123! | No |
| Globex Admin | admin@globex.com | AdminPass123! | No |

## 4. Seed Data Included

- 2 tenants (Acme Corp, Globex Industries)
- 7 users across roles
- 5 ticket categories (Email, Hardware, Network, Software, Access)
- 4 priorities (P1-P4) with SLA targets
- 10 sample tickets in various statuses
- 3 KB categories, 3 published articles
- 3 service catalog offerings with dynamic forms
- SLA policies per priority
- Escalation rules (3 levels)

## 5. Key Talking Points

- **Modular architecture**: 11 bounded contexts, any module extractable to microservice
- **AI is decision support, not decision maker**: Every AI prediction has confidence + human-in-the-loop
- **Multi-tenant**: Row Level Security at database level, complete data isolation
- **Production-grade**: HttpOnly cookies, MFA, rate limiting, security headers, non-root containers
- **Observable**: Prometheus metrics, Grafana dashboards, Jaeger tracing, Loki logs, Alertmanager
- **Tested**: Unit, integration, E2E, load, accessibility, AI evaluation
- **CI/CD**: GitHub Actions with staging auto-deploy and production approval gate

## 6. Exit Criteria

- [ ] Login works with all demo credentials
- [ ] Ticket creation shows AI suggestions
- [ ] Ticket status transitions follow valid lifecycle
- [ ] SLA dashboard shows metrics
- [ ] AI chatbot responds and escalates
- [ ] KB articles display and accept feedback
- [ ] Admin pages accessible only to admin role
- [ ] Grafana dashboards load
- [ ] No console errors during demo