# AI-Powered IT Service Management & Incident Resolution Platform

> **Enterprise-grade, AI-powered ITSM platform built to a genuine 10/10 engineering standard.**  
> Intelligent ticket management, incident prediction, SLA management, service catalog, knowledge base, and AI support — with full observability, security, and CI/CD.

[![CI Status](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/actions/workflows/ci.yml/badge.svg)](https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## 🎯 Mission

Deliver a production-grade AI-ITSM platform with independently verifiable evidence across all eight quality categories:
1. Engineering Quality
2. Production Readiness
3. Features & Functionality
4. Testing & QA
5. UI/UX Quality
6. AI Capabilities
7. Portfolio & Interview Credibility
8. Release Confidence

## 🏗️ Architecture

**Modular monolith with bounded contexts** + isolated AI microservice.

| Layer | Technology |
|-------|------------|
| Backend API | NestJS (TypeScript) |
| AI Service | FastAPI (Python) |
| Frontend | React (TypeScript) + Vite + Tailwind CSS |
| Database | PostgreSQL 15 |
| Cache / Sessions | Redis 7 |
| Message Queue | RabbitMQ |
| Object Storage | MinIO (S3-compatible) |
| Container | Docker |
| CI/CD | GitHub Actions |
| Monitoring | Prometheus + Grafana + Loki + Jaeger |

See `docs/02-architecture/` for full architecture, ADRs, database design, API contracts, and security architecture.

## 📁 Repository Structure

```
apps/
  api/          # NestJS backend (modular monolith)
  ai/           # FastAPI AI microservice
  web/          # React frontend
docker/         # Dockerfiles + Compose
docs/           # Planning, architecture, testing, devops, audit
infra/          # K8s, Prometheus, Grafana, Loki
scripts/        # Seed, migrations
.github/        # CI/CD workflows
```

See `docs/02-architecture/folder-structure.md` for the detailed layout.

## 🚀 Quick Start (Local Development)

```bash
# 1. Clone
git clone <repository-url>
cd "AI-Powered IT Service Management & Incident Resolution Platform"

# 2. Environment
cp .env.example .env.development
# Edit .env.development with your values

# 3. Start all services (Docker Compose)
docker compose up -d

# 4. Run migrations
docker compose exec api npm run migration:run

# 5. Seed database (development only)
docker compose exec api npm run seed

# 6. Access
# API:           http://localhost:3000
# Web:           http://localhost:5173
# Swagger UI:    http://localhost:3000/api
# MinIO Console: http://localhost:9001
# Grafana:       http://localhost:3001
```

Stop: `docker compose down`

## 🧪 Testing

```bash
# Backend unit + integration
cd apps/api && npm test

# Frontend unit
cd apps/web && npm test

# E2E (Playwright)
cd apps/web && npm run test:e2e

# AI service tests
cd apps/ai && pytest

# Load test (k6)
k6 run scripts/load/test.js
```

See `docs/04-testing/test-strategy.md` for the full testing strategy.

## 🔒 Security

- TLS 1.2+, RBAC, MFA, rate limiting, OWASP-aligned controls
- Security policy: `docs/06-security/security-policy.md`
- Report vulnerabilities: see SECURITY.md

## 📊 AI Capabilities

- Auto-categorization, prioritization, and smart assignment of tickets
- AI chatbot for first-line support with escalation to tickets
- AI-assisted knowledge base article generation
- Incident prediction and anomaly detection
- Offline evaluation harness with measurable accuracy

See `docs/02-architecture/ai-architecture.md`.

## 📦 Deployment

- Staging: auto-deploy on green `main` merge (GitHub Actions)
- Production: manual approval gate, blue/green rollout, rollback < 5 min
- See `docs/05-devops/ci-cd-pipeline.md` and `docs/05-devops/deployment-guide.md`

## 📋 Documentation

| Document | Location |
|----------|----------|
| Project Charter | `docs/01-discovery/project-charter.md` |
| Requirements & Acceptance Criteria | `docs/01-discovery/` |
| System Architecture | `docs/02-architecture/system-architecture.md` |
| Database Design | `docs/02-architecture/database-design.md` |
| API Contracts | `docs/02-architecture/api-contracts.md` |
| AI Architecture | `docs/02-architecture/ai-architecture.md` |
| Security Architecture | `docs/02-architecture/security-architecture.md` |
| Coding Standards | `docs/03-development/coding-standards.md` |
| Test Strategy | `docs/04-testing/test-strategy.md` |
| CI/CD Pipeline | `docs/05-devops/ci-cd-pipeline.md` |
| Monitoring Strategy | `docs/05-devops/monitoring-strategy.md` |
| Deployment Guide | `docs/05-devops/deployment-guide.md` |
| Quality Scorecard (Audit) | `docs/08-audit/quality-scorecard.md` |

## 🏆 Quality Target

Overall score target: **10.0 / 10** (evidence-based, all eight categories).  
See `docs/08-audit/quality-scorecard.md` for the independent audit scorecard.

## 🤝 Contributing

1. Fork the repo
2. Create a feature branch: `feature/TICKET-123-description`
3. Follow conventional commits: `feat(scope): subject`
4. Ensure CI passes (lint, tests, security scan)
5. Submit PR with ≥ 1 peer review

See `docs/03-development/coding-standards.md`.

## 📄 License

MIT License — see `LICENSE`.

---

**Built like a professional software product, not a college project.**
