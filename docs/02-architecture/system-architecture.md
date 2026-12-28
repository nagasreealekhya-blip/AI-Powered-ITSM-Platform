# System Architecture — Enterprise AI-Powered ITSM Platform

## 1. Architecture Style

**Modular Monolith with Bounded Contexts (deployable to microservices)**

- Single codebase for core API (NestJS), organized by domain modules (Incident, Problem, Change, SLA, KB, Auth, Analytics, AI client)
- AI Service as separate FastAPI microservice (independent deploy)
- Clear module boundaries via NestJS modules + DTOs; no cross-module direct service calls without going through defined interfaces
- Designed so any module can be extracted to its own service later without redesign

This balances development speed (monolith) with operational independence where it matters (AI service).

## 2. High-Level Component Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           CLIENT LAYER                                      │
│  ┌─────────┐  ┌──────────────┐  ┌────────────┐  ┌─────────────────────┐   │
│  │  Web    │  │  Mobile Web  │  │  Chatbot   │  │  Third-party API    │   │
│  │  (React)│  │  (Responsive)│  │  Widget    │  │  Clients (OpenAPI)  │   │
│  └────┬────┘  └──────┬───────┘  └─────┬──────┘  └───────────┬─────────┘   │
└───────┼──────────────┼───────────────┼─────────────────────┼───────────────┘
        │              │               │                     │
        └──────────────┴───────────────┴─────────────────────┘
                                  │
                        ┌─────────▼─────────┐
                        │  API GATEWAY / LB │  (TLS, rate limiting, CORS)
                        │   (NestJS + Nginx)│
                        └─────────┬─────────┘
                                  │
        ┌─────────────────────────┼─────────────────────────┐
        │                         │                         │
        ▼                         ▼                         ▼
┌───────────────┐       ┌─────────────────┐       ┌─────────────────┐
│   Auth Module │       │  Incident Mod.  │       │   AI Service    │
│  (JWT, MFA,   │       │  (tickets, SLA) │       │  (FastAPI)      │
│   RBAC, Audit)│       └────────┬────────┘       └────────┬────────┘
└───────────────┘                │                         │
        │                        │                         │
        ▼                        ▼                         �
┌───────────────┐       ┌─────────────────┐       ┌─────────────────┐
│  Problem Mod. │       │   SLA Module    │       │   RabbitMQ      │
│  (RCA, KE)    │       │  (policies,     │       │  (async jobs)   │
└───────────────┘       │   breach, esc.) │       └────────┬────────┘
        │               └─────────────────┘                │
        ▼                      ▲                            │
┌───────────────┐              │                            │
│  Change Mod.  │              │                            │
│  (approvals)  │              │                            │
└───────────────┘              │                            │
        │                      │                            │
        ▼                      │                            │
┌───────────────┐              │                            │
│ Service Cat.  │              │                            │
│  Module       │              │                            │
└───────┬───────┘              │                            │
        │                      │                            │
        ▼                      │                            │
┌───────────────┐              │                            │
│  KB Module    │──────────────┼────────────────────────────┘
│  (articles,   │              │
│   search)     │              │
└───────┬───────┘              │
        │                      │
        ▼                      │
┌───────────────┐              │
│ Analytics Mod.│              │
└───────┬───────┘              │
        │                      │
        ▼                      │
┌──────────────────────────────┴──────────────────────────────────────────┐
│                      DATA & INFRASTRUCTURE LAYER                          │
│                                                                           │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐  │
│  │ PostgreSQL  │   │     Redis   │   │    MinIO    │   │  Observability│  │
│  │ (primary)   │   │ (cache/sess)│   │ (attachments│   │  Prometheus │  │
│  └─────────────┘   └─────────────┘   │  + KB docs) │   │  Grafana    │  │
│                                      └─────────────┘   │  Loki       │  │
│                                                         │  Jaeger     │  │
│                                                         └─────────────┘  │
└───────────────────────────────────────────────────────────────────────────┘
```

## 3. Module Boundaries & Responsibilities

| Module | Responsibility | Key Entities | Exposes |
|--------|---------------|--------------|---------|
| Auth | Authentication, MFA, RBAC, sessions, audit | User, Role, Permission, Session, AuditLog | `/api/v1/auth/*` |
| Incident | Ticket lifecycle, triage, comments, attachments | Ticket, TicketComment, TicketAttachment | `/api/v1/incidents/*` |
| Problem | Root cause, known errors, incident linking | Problem, KnownError | `/api/v1/problems/*` |
| Change | Change requests, approvals, CAB | ChangeRequest, ChangeApproval | `/api/v1/changes/*` |
| SLA | SLA policies, clocks, breach, escalation | SLAPolicy, SLABreach, Escalation | `/api/v1/sla/*` |
| Service Catalog | Service offerings, requests | Service, ServiceRequest | `/api/v1/catalog/*` |
| Knowledge Base | Articles, search, feedback | KBArticle, KBFeedback | `/api/v1/kb/*` |
| Analytics | Dashboards, reports, metrics | (read models) | `/api/v1/analytics/*` |
| AI Client | Calls AI service, handles fallbacks | (service client) | Internal only |
| AI Service (FastAPI) | Triage, prediction, chatbot, article gen | (models, vectors) | `/api/v1/ai/*` |

## 4. Data Flow: Ticket Creation (Critical Path)

```
1. End user submits ticket via React frontend
   └─→ POST /api/v1/incidents (JWT bearer)
2. API Gateway validates JWT, rate limit, CORS
3. IncidentController validates DTO (class-validator)
4. IncidentService:
   a. Creates Ticket record (status=New)
   b. Starts SLA clock (SLAPolicy lookup by priority)
   c. Publishes TicketCreated event to RabbitMQ
5. AI Service consumes TicketCreated (async):
   a. Runs triage model (category, priority, assignee)
   b. Writes suggestions back via AI Client → PATCH /api/v1/incidents/:id/ai-suggestions
6. Frontend polls/receives SSE/WebSocket for AI suggestions → displays with confidence
7. Technician confirms/adjusts → ticket moves to Assigned
8. Notifications: RabbitMQ → email/in-app to assignee
```

## 5. Data Flow: AI Triage (Sync Fallback)

```
Frontend → POST /api/v1/incidents/:id/triage
           → AI Client calls FastAPI /api/v1/ai/triage (sync, 3s timeout)
           → FastAPI returns category/priority/assignee + confidence
           → If timeout/error → fallback: manual triage UI, log error, alert
```

## 6. Security Architecture Layers

| Layer | Control |
|-------|---------|
| Network | TLS 1.2+, WAF (optional), CORS restricted to trusted origins |
| Transport | JWT RS256, short access (15m), refresh token rotation, HttpOnly Secure SameSite cookies |
| Application | NestJS Guards (roles/permissions), class-validator DTOs, parameterized queries (TypeORM/Prisma) |
| Data | AES-256 at rest (PG encryption), PII masking in logs, field-level encryption for sensitive fields |
| Infra | Non-root containers, secrets via env/vault, dependency scanning, no secrets in git |

## 7. Observability Architecture

| Signal | Tool | Scope |
|--------|------|-------|
| Metrics | Prometheus + Grafana | HTTP duration, error rate, queue length, AI inference time, DB connections |
| Logs | Loki + structured JSON | All services, correlation IDs, request IDs |
| Tracing | Jaeger (OpenTelemetry) | Cross-service trace: API → AI Service → DB |
| Alerts | Prometheus Alertmanager | 5xx > 1%, p95 latency, AI service down, SLA breach spike |
| Errors | Sentry | Frontend + backend unhandled exceptions |

## 8. Deployment Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   DEV        │     │   STAGING    │     │  PRODUCTION  │
│  (Docker     │     │  (K8s or     │     │  (K8s mngd   │
│   Compose)   │     │   Compose)   │     │   or Compose)│
└──────┬───────┘     └──────┬───────┘     └──────┬───────┘
       │                   │                    │
       └───────────────────┴────────────────────┘
                              │
                    GitHub Actions CI/CD
                    (lint → test → build → scan → deploy)
```

Promote via GitHub Environments: `dev` → `staging` → `production` with required approvals for prod.

## 9. Scalability Strategy

- **Stateless API:** NestJS behind load balancer; sessions in Redis
- **Read replicas:** PostgreSQL read replica for analytics/read-heavy queries
- **Async offload:** Notifications, AI jobs, reports to RabbitMQ workers
- **Auto-scale:** K8s HPA on CPU/memory; Compose scale for single-node
- **CDN:** Static assets served via CDN/Nginx cache

## 10. Evolution Path (v1 → v2)

| v1 (Now) | v2 (Future) |
|----------|-------------|
| Modular monolith API | Extract Incident/Problem to separate services |
| RabbitMQ | Kafka (higher throughput) |
| PostgreSQL full-text | Elasticsearch |
| Docker Compose prod | Managed K8s (EKS/GKE/AKS) |
| AI via FastAPI (sync+async) | AI platform with model versioning, A/B testing |

---

**Approver:** ___________________  **Date:** __________
