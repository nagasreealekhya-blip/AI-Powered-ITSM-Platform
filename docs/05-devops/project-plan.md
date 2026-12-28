# Project Plan & Milestones — Enterprise AI-Powered ITSM Platform

## 1. Delivery Approach

- **Methodology:** Agile Scrum, 2-week sprints
- **Team:** Product Owner, Engineering Lead, Backend Lead, Frontend Lead, AI Lead, QA Lead, DevOps/SRE Lead, Security Lead
- **Cadence:** Sprint planning → development → review → retrospective → demo
- **Definition of Ready (DoR) / Definition of Done (DoD):** see `docs/01-discovery/acceptance-criteria.md`

## 2. Sprint Plan (12 Sprints ≈ 24 Weeks to MVP)

### Phase 0 — Foundation (Sprints 0–1)

| Sprint | Focus | Deliverables |
|--------|-------|--------------|
| Sprint 0 | Project setup & architecture | Repo structure, CI pipeline skeleton, Docker Compose, tech stack decision (ADR-001), database choice (ADR-002), folder structure, coding standards, `.env.example`, README |
| Sprint 1 | Auth & RBAC core | User registration, login, JWT + refresh tokens, MFA (TOTP), roles/permissions, session management, audit logging, auth unit + integration tests |

### Phase 1 — Core ITSM (Sprints 2–5)

| Sprint | Focus | Deliverables |
|--------|-------|--------------|
| Sprint 2 | Incident management | Ticket create/read/update, status lifecycle, categories, priorities, ticket number generation, ticket list with pagination/filter, incident module tests |
| Sprint 3 | AI triage | FastAPI AI service skeleton, categorization + priority + assignment models, confidence scoring, AI client in NestJS, human-in-the-loop UI, AI eval harness |
| Sprint 4 | Comments, attachments, audit | Public comments + internal notes, file attachments (MinIO + virus scan), ticket_audit immutable log, ticket detail view |
| Sprint 5 | SLA management | SLA policies, SLA clock, breach detection, escalation notifications, SLA dashboard, SLA unit + integration tests |

### Phase 2 — Extended ITSM (Sprints 6–8)

| Sprint | Focus | Deliverables |
|--------|-------|--------------|
| Sprint 6 | Problem management | Problem records, root cause analysis, known errors, incident→problem linking, problem dashboard |
| Sprint 7 | Change management | Change requests, approval workflow, CAB, change calendar, rollback plans |
| Sprint 8 | Service catalog | Service catalog, service requests with dynamic forms, approval routing, request tracking |

### Phase 3 — Knowledge & Analytics (Sprints 9–10)

| Sprint | Focus | Deliverables |
|--------|-------|--------------|
| Sprint 9 | Knowledge base | KB articles, categories, full-text + semantic search, feedback, AI-assisted article generation from resolved tickets |
| Sprint 10 | Analytics & reporting | Executive dashboard, agent performance, SLA compliance, custom reports, CSV/PDF export |

### Phase 4 — AI Chatbot & Polish (Sprints 11–12)

| Sprint | Focus | Deliverables |
|--------|-------|--------------|
| Sprint 11 | AI chatbot | Chatbot widget, KB grounding, sentiment analysis, escalation to ticket, conversation logging |
| Sprint 12 | Hardening & MVP release | Performance optimization, load testing, security scan remediation, accessibility audit (WCAG AA), staging deploy, smoke tests, MVP release candidate |

## 3. Milestones

| Milestone | Target | Criteria |
|-----------|--------|----------|
| M1: Architecture sign-off | End Sprint 1 | ADRs approved, tech stack decided, CI skeleton green |
| M2: Auth MVP | End Sprint 2 | Registration, login, MFA, RBAC working with tests |
| M3: Core incident flow | End Sprint 4 | Tickets end-to-end with audit, attachments |
| M4: AI triage live | End Sprint 5 | AI suggestions with confidence, eval harness running |
| M5: SLA + problem | End Sprint 6 | SLA tracking + breach escalation, problem linkage |
| M6: Extended ITSM | End Sprint 8 | Change management + service catalog complete |
| M7: KB + analytics | End Sprint 10 | Knowledge base + analytics dashboard |
| M8: Chatbot + hardening | End Sprint 12 | Chatbot, load tested, security scanned, accessibility audited |
| M9: MVP Release | End Sprint 12 + 1 week | Staging validated, production release candidate |

## 4. CI/CD Milestones (Parallel)

| Milestone | Target | Evidence |
|-----------|--------|----------|
| CI pipeline green | Sprint 0 | `.github/workflows/ci.yml` passing |
| Staging auto-deploy | Sprint 2 | `cd-staging.yml` deploying on main |
| Production approval gate | Sprint 10 | `cd-production.yml` with environments |
| Monitoring + alerting | Sprint 8 | Prometheus/Grafana/Loki/Jaeger + alerts |
| Load test baseline | Sprint 11 | k6 report meeting targets |
| Security scan clean | Sprint 11 | 0 critical/high (Snyk, Trivy, ZAP) |

## 5. Release Criteria (MVP)

- All P0 functional requirements implemented & tested
- 100% of P0 acceptance criteria have passing E2E tests
- Backend coverage ≥ 70%, frontend ≥ 60%
- Load test: 500 concurrent, p95 < 500ms API, 0% 5xx
- Security scan: 0 critical/high
- Accessibility: WCAG 2.1 AA, 0 axe-core violations
- AI accuracy: ≥ 85% on holdout set
- Staging deploy smoke-tested
- Quality scorecard: all categories ≥ 9.0, overall ≥ 9.5

## 6. Risks & Mitigation (Delivery)

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Scope creep | High | Medium | Strict DoR/DoD, change control, MVP freeze after Sprint 6 |
| AI accuracy below target | Medium | High | Human-in-the-loop, eval harness, fallback to manual |
| Slippage on sprints | Medium | Medium | 20% buffer capacity, prioritize P0, descoping P2 |
| Security findings late | Low | High | Security review each sprint, DAST in staging |
| Key person dependency | Medium | Medium | Documentation, pairing, cross-training |

## 7. Communication

| Ceremony | Frequency | Attendees | Output |
|----------|-----------|-----------|--------|
| Sprint planning | Every 2 weeks | Whole team | Sprint backlog, DoR items |
| Daily standup | Daily | Dev team | Impediments, progress |
| Sprint review | Every 2 weeks | Team + stakeholders | Demo, feedback |
| Retrospective | Every 2 weeks | Dev team | Improvement actions |
| Architecture review | Monthly | Leads | ADR updates |
| Security review | Each sprint | Security lead | Threat model updates |
| Stakeholder demo | Monthly | Product owner + execs | Progress vs roadmap |

---

**Product Owner:** ___________________  **Date:** __________  
**Engineering Lead:** ___________________  **Date:** __________
