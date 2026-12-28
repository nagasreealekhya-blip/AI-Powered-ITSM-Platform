# Technology Stack Decision — ADR-001

**Status:** Proposed  
**Decision Makers:** Engineering Lead, Architecture Review Board  
**Date:** 2026-12-27  
**Supersedes:** None

## 1. Decision Context

We need a technology stack for an enterprise AI-powered ITSM platform that must:
- Be production-grade and horizontally scalable
- Support real AI integrations (triage, chatbot, prediction)
- Be secure by design (OWASP, RBAC, audit)
- Be fully testable (unit, integration, E2E, load)
- Be containerized and CI/CD ready
- Allow a small team to build and maintain it independently

## 2. Selected Stack

| Layer | Technology | Version | Rationale |
|-------|-----------|---------|-----------|
| **Backend (API)** | NestJS (TypeScript) | 10.x | Enterprise modular architecture, dependency injection, built-in validation/guards/interceptors, TypeScript type safety, rich ecosystem |
| **AI Service** | FastAPI (Python) | 0.100+ | Best-in-class ML/AI library ecosystem (scikit-learn, transformers, sentence-transformers), async, OpenAPI auto-docs |
| **Frontend** | React (TypeScript) + Vite | React 18, Vite 5 | Component-based, strong typing, fast dev/build, large ecosystem, React Query for server state |
| **Styling** | Tailwind CSS + Headless UI | Tailwind 3 | Utility-first, responsive, accessible primitives, design-system friendly |
| **State Management** | TanStack Query + Zustand | Latest | Server state caching/sync, lightweight client state |
| **Database (Primary)** | PostgreSQL | 15 | ACID, JSONB, mature, excellent tooling, relational fit for tickets/SLA/audit |
| **Cache & Sessions** | Redis | 7 | Session store, rate-limit counters, AI result caching, pub/sub |
| **Search** | PostgreSQL full-text + (optional) Elasticsearch | — | Start with PG full-text (KISS), add Elasticsearch v2 if search demands |
| **Message Queue** | RabbitMQ | 3.12 | Reliable async: notifications, AI jobs, report generation, email |
| **Object Storage** | MinIO (S3-compatible) | Latest | Ticket attachments, local dev-friendly, S3-compatible for prod |
| **Container** | Docker | Latest | Multi-stage builds, non-root, reproducible |
| **Orchestration** | Docker Compose (dev/staging), K8s (prod option) | — | Compose for simplicity, K8s for production scale |
| **CI/CD** | GitHub Actions | — | Native to repo, matrix builds, cache, deploy to staging/prod |
| **Auth** | JWT (RS256) + Refresh + TOTP | — | Stateless access tokens, rotatable refresh, MFA |
| **API Spec** | OpenAPI 3.0 + Swagger UI | — | Auto-generated from NestJS decorators, contract-first |
| **Testing (Backend)** | Jest + Supertest | — | Unit + integration, coverage |
| **Testing (Frontend)** | Vitest + React Testing Library + Playwright | — | Unit, component, E2E |
| **Load Testing** | k6 | — | Developer-friendly, scriptable, CI-integrable |
| **Security Scanning** | Snyk + npm audit + OWASP ZAP | — | Dependency + DAST scanning |
| **Monitoring** | Prometheus + Grafana + Loki | — | Metrics, dashboards, log aggregation |
| **Tracing** | OpenTelemetry + Jaeger | — | Distributed tracing across services |
| **Error Tracking** | Sentry (self-hosted option) | — | Frontend + backend error capture |
| **Documentation** | TypeDoc + Swagger + Markdown | — | Code docs + API docs + architectural docs |

## 3. Why Not Alternatives

| Alternative | Reason Rejected |
|-------------|-----------------|
| Django / Django REST | Strong, but TypeScript end-to-end reduces context switching; NestJS better matches enterprise modular pattern |
| Spring Boot | Verbose, slower iteration for a small team; JVM memory overhead for dev |
| Next.js (full-stack) | Mixes frontend/backend concerns; we want clean API separation for mobile/third-party clients later |
| MongoDB | Ticket/SLA/audit data is relational; ACID and complex queries favor PostgreSQL |
| MySQL | PostgreSQL superior JSONB, full-text, and advanced indexing for this use case |
| Kafka | Overkill for v1 notification/AI volume; RabbitMQ simpler and sufficient |
| Custom ML model training | No GPU budget; use API-based or open-weight models via FastAPI microservice |

## 4. AI Integration Pattern

The AI service is a **separate FastAPI microservice** called synchronously (triage) and asynchronously (prediction, article gen, chatbot) via RabbitMQ. Reasons:
- Python ML libs don't run well in Node
- Isolates AI load from core API
- Can scale AI independently
- Easy to swap models without touching core API

Communication: REST (sync triage) + AMQP (async jobs).

## 5. Deployment Tiers

| Tier | Stack | Purpose |
|------|-------|---------|
| Dev | Docker Compose, local | Developer inner loop |
| Staging | Docker Compose / K8s, cloud | Pre-prod validation, smoke tests, load tests |
| Production | K8s (managed) or Docker Compose, cloud | Real users, monitoring, alerts |

## 6. Diagram (Text)

```
┌─────────────┐      HTTPS/WSS      ┌──────────────────────┐
│   React     │◄───────────────────►│  NestJS API Gateway  │
│  (Vite)     │                     │  (port 3000)         │
└─────────────┘                     └──────────┬───────────┘
                                              │ gRPC/REST
                                              ▼
                                      ┌─────────────────┐
                                      │  PostgreSQL     │◄── Redis (cache/sessions)
                                      │  (port 5432)    │    (port 6379)
                                      └─────────────────┘
                                              │
                                              ▼ (AMQP)
                                      ┌─────────────────┐
                                      │ RabbitMQ        │◄── Async jobs
                                      │  (port 5672)    │    (notifications, AI, reports)
                                      └──────┬──────────┘
                                             │
                                             ▼
                                      ┌─────────────────┐
                                      │ FastAPI AI      │◄── scikit-learn / transformers
                                      │  Service (8000) │
                                      └─────────────────┘
                                              │
                                              ▼
                                      ┌─────────────────┐
                                      │ MinIO (S3)      │◄── Ticket attachments
                                      │  (port 9000)    │
                                      └─────────────────┘
```

Cross-cutting: Prometheus/Grafana (metrics), Loki (logs), Jaeger (tracing), Sentry (errors) scrape all services.

## 7. Consequences

**Positive:**
- Type safety end-to-end (TypeScript)
- Enterprise modularity (NestJS modules)
- AI isolation and scalability
- Strong ecosystem for testing and security
- Docker-native, CI/CD friendly

**Negative / Risks:**
- Two languages to maintain (TS + Python)
- AI service adds operational complexity (mitigated by Compose/K8s)
- NestJS learning curve for junior devs (mitigated by coding standards + mentoring)

## 8. Review & Revisit

Revisit after Sprint 2 (vertical slice complete). If AI volume warrants, migrate RabbitMQ → Kafka; if search demands, add Elasticsearch.

---

**Approver:** ___________________  **Date:** __________
