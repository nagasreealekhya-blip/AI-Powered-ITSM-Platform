# Demo Script — AI-Powered ITSM Platform

## Demo Overview

**Duration:** 15 minutes  
**Audience:** Interviewers, stakeholders, technical reviewers  
**Goal:** Demonstrate end-to-end ITSM workflows with AI capabilities

## Pre-Demo Checklist

- [ ] Platform deployed and accessible
- [ ] Test data seeded (100 tickets, mixed statuses)
- [ ] AI models trained (triage model with 90%+ accuracy)
- [ ] Demo accounts created (admin, manager, technician, requester)
- [ ] Browser open to `https://app.itsm.ai`

## Demo Flow (15 Minutes)

### 0:00–0:30 — Introduction

- Introduce the platform: "Enterprise AI-Powered ITSM built to 10/10 engineering standards"
- Show the login page and security features (MFA, RBAC)
- Log in as a service desk manager

### 0:30–2:00 — Incident Creation with AI Triage

1. Log in as a requester (Samira Patel)
2. Click **"New Ticket"**
3. Enter: "Email not working since 9am, cannot send or receive"
4. **Observe AI triage**: Category = Email/Exchange (92% confidence), Priority = P2-High (85%), Assignee = Jordan Reyes (78%)
5. Note the "requires confirmation" flag for low-confidence predictions
6. Confirm suggestions and submit
7. Ticket number INC-1001 is generated with SLA clock started

### 2:00–4:00 — Technician Workflow

1. Log in as technician (Jordan Reyes)
2. View incident queue — see auto-assigned ticket
3. Click ticket to view details
4. Observe AI suggestions with confidence scores
5. Add internal note: "Checking Exchange server logs"
6. Add public comment: "We're investigating the issue"
7. Change status to "In Progress", then "Resolved"
8. SLA compliance tracked automatically

### 4:00–6:00 — AI Chatbot (First-Line Support)

1. Log in as requester
2. Open chat widget
3. Ask: "How do I reset my VPN password?"
4. Observe chatbot answer from knowledge base
5. Ask a complex question: "My Outlook is crashing with error 0x800"
6. Chatbot escalates and offers to create a ticket
7. Ticket auto-created with conversation transcript attached

### 6:00–8:00 — SLA Management & Escalation

1. Log in as service desk manager
2. Navigate to **SLA Dashboard**
3. View SLA compliance % by priority
4. Demonstrate SLA breach: Show ticket past resolution time
5. Observe automatic escalation notification
6. Escalate ticket to service desk manager

### 8:00–10:00 — Problem Management (Root Cause)

1. Navigate to **Problems**
2. Create problem: "Recurring Exchange outages"
3. Link multiple incidents (INC-1001, INC-1002, INC-1005)
4. Document root cause: "DNS misconfiguration on primary server"
5. Document workaround: "Restart DNS service"
6. Convert to **Known Error**
7. Generate KB article from problem resolution

### 10:00–12:00 — Knowledge Base & Search

1. Navigate to **Knowledge Base**
2. Search for "VPN password"
3. Observe AI-generated article with helpfulness score
4. Mark article as helpful
5. Observe search ranking adjustment

### 12:00–14:00 — Analytics Dashboard

1. Navigate to **Analytics**
2. View executive dashboard:
   - Ticket volume by priority
   - SLA compliance %
   - Average resolution time
   - Agent performance table
3. View ticket trends over time
4. Export report as CSV

### 14:00–15:00 — Production Readiness & Wrap-up

1. Show monitoring dashboard (Prometheus/Grafana)
2. Show CI/CD pipeline (GitHub Actions)
3. Show security scan results (Snyk, Trivy, OWASP ZAP - all clean)
4. Show audit log (immutable, tamper-evident)
5. Conclude: "Production-grade, 10/10 engineering across all 8 categories"

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@corp.com | AdminPass123! |
| Manager | manager@corp.com | MgrPass123! |
| Technician | tech@corp.com | TechPass123! |
| Requester | requester@corp.com | ReqPass123! |

## Key Talking Points

- **AI-First**: Auto-triage with confidence scores, human-in-the-loop
- **Production-Grade**: Docker, CI/CD, monitoring, security scanning
- **Enterprise RBAC**: 5 roles, 12+ permissions, audit logging
- **SLA-Driven**: Automated breach detection and escalation
- **Full Lifecycle**: Incident → Problem → Known Error → KB Article
- **Observable**: Metrics, logs, tracing, alerts, dashboards

---

**Demo Version:** 1.0  
**Platform Version:** 1.0.0
