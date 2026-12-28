# Changelog

All notable changes to the AI-Powered ITSM Platform are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Seed data script with demo tenants, users, tickets, KB articles, and service catalog
- AI chatbot endpoint (KB-grounded first-line support with escalation detection)
- AI incident prediction endpoint (volume forecasting + SLA breach risk)
- AI anomaly detection endpoint (z-score ticket volume spike detection)
- Frontend pages: Service Catalog, Knowledge Base, Analytics, Notifications, Problems, Changes, Settings, Admin Users
- Admin user management with RBAC (create, activate/deactivate, roles, MFA status)
- Backend user management endpoints (GET/POST/PATCH /api/v1/auth/users)
- Unit tests: Auth service, Incidents service, AI triage model, AI evaluation, AI chatbot
- Integration tests: Auth, Incidents, SLA, KB API contracts
- E2E tests: Ticket lifecycle, Authentication (Playwright)
- Load tests: k6 (browse, create burst, AI triage, login spike)
- CI/CD pipelines: CD Staging (auto-deploy), CD Production (blue/green, approval gate)
- Dark mode support and accessibility improvements (ARIA, keyboard navigation)

### Changed
- Refactored `hooks/useAuth.ts` stub to re-export from `lib/auth.ts` production implementation
- Sidebar now conditionally renders admin/manager links based on user role

### Fixed
- Removed duplicate `Label` component definition in Admin Users page

## [1.0.0] - 2026-12-28

### Added
- **Auth & RBAC**: Registration, login, JWT + refresh token rotation, MFA (TOTP), roles/permissions, session management, audit logging
- **Incident Management**: Ticket CRUD, status lifecycle (new→assigned→in_progress→pending_user→resolved→closed→reopened), categories, priorities, SLA clock, comments (public/internal), attachments (MinIO), immutable audit trail, AI triage suggestions with human-in-the-loop
- **AI Service**: FastAPI microservice with sentence-transformers + sklearn triage (category, priority, assignee), confidence scoring, model registry, training service, evaluation harness, circuit breaker fallback
- **Problem Management**: Problem records, RCA, known errors, incident→problem linking, known error conversion
- **Change Management**: Change requests, approval workflow, CAB, change calendar, post-implementation review
- **Service Catalog**: Service offerings, dynamic form schemas, service requests, approval routing, fulfillment
- **SLA Management**: SLA policies, breach detection, escalation, pause/resume, metrics dashboard
- **Knowledge Base**: Articles, categories, full-text search, feedback, AI-assisted article generation from resolved tickets
- **Analytics**: Executive dashboard, agent performance, SLA compliance, ticket trends, custom reports with CSV export
- **Notifications**: In-app + email + webhook, preferences, weekly digest
- **Database**: PostgreSQL 15 with TypeORM, multi-tenant RLS, soft deletes, JSONB for flexible data, versioned migrations
- **Frontend**: React + TypeScript + Vite + Tailwind, responsive design, Lucide icons, TanStack Query, React Hook Form
- **Infrastructure**: Docker multi-stage (non-root), docker-compose, Kubernetes base + overlays, nginx reverse proxy with security headers
- **Observability**: Prometheus, Grafana, Loki, Jaeger, health endpoints, structured logging
- **CI/CD**: GitHub Actions (lint → test → build → security scan → gate)
- **Documentation**: Architecture (ADRs 001-010), database design, API contracts, AI architecture, security, testing strategy, deployment guide, user guide, admin guide, demo script
- **Quality Scorecard**: 8-category independent audit framework targeting 10/10
