# 📚 Documentation Index

> The complete map of every document in the [`docs/`](./) directory of the
> **AI-Powered IT Service Management & Incident Resolution Platform (ResolveIQ)**.
> This index is generated from the files currently on `main`; every entry links
> directly to its source document.

**75 Markdown documents across 8 sections.**

**Top-level project documents:**

- [Project README](../README.md) — overview, architecture, quick start and status
- [Contributing](../CONTRIBUTING.md) — setup, conventions, tests and pull-request workflow
- [Security Policy](../SECURITY.md) — private vulnerability reporting and security posture
- [CHANGELOG](../CHANGELOG.md) — notable changes (Keep a Changelog)
- [REMEDIATION](../REMEDIATION.md) — runbook to close the audit gaps (7.5 → 9.5+)
- [LICENSE](../LICENSE) — MIT License

---

## Section map

| # | Section | What it covers | Start here |
|---|---------|----------------|------------|
| 01 | **Discovery & Requirements** (6) | Project charter, problem statements, user personas, functional and non-functional requirements, and acceptance criteria. | [Project Charter](01-discovery/project-charter.md) |
| 02 | **Architecture & Design** (17) | System, AI and security architecture, database design, API contracts, folder structure, technology decisions and Architecture Decision Records (ADRs). | [System Architecture](02-architecture/system-architecture.md) |
| 03 | **Development Standards** (1) | Coding standards and engineering conventions for the monorepo. | [Coding Standards](03-development/coding-standards.md) |
| 04 | **Testing & QA** (2) | Test strategy across unit, integration, E2E, AI evaluation and load testing, plus the accessibility audit. | [Test Strategy](04-testing/test-strategy.md) |
| 05 | **DevOps, CI/CD & Delivery** (6) | CI/CD pipeline, deployment guide, monitoring strategy, project plan, release evidence and the remediation plan to 10/10. | [CI/CD Pipeline](05-devops/ci-cd-pipeline.md) |
| 06 | **Security & Compliance** (4) | Security policy, security headers, scan reports and accepted-risk register. | [Security Policy](06-security/security-policy.md) |
| 07 | **User, Admin & Demo Documentation** (5) | End-user guide, administrator guide, demo script and the UI/UX design system. | [User Guide](07-documentation/user-guide/README.md) |
| 08 | **Audit, Quality & Roadmap** (34) | Repository inventory, architecture/defect/security/dependency/tenant-isolation/AI/Docker/UI audits, quality scorecard, prioritised roadmap and dated audit evidence. | [Audit Summary](08-audit/AUDIT-SUMMARY.md) |

---

## 01 · Discovery & Requirements

Project charter, problem statements, user personas, functional and non-functional requirements, and acceptance criteria.

_6 documents._

- [Acceptance Criteria — Enterprise AI-Powered ITSM Platform](01-discovery/acceptance-criteria.md)
- [Functional Requirements — Enterprise AI-Powered ITSM Platform](01-discovery/functional-requirements.md)
- [Non-Functional Requirements — Enterprise AI-Powered ITSM Platform](01-discovery/non-functional-requirements.md)
- [Problem Statements — Enterprise AI-Powered ITSM Platform](01-discovery/problem-statements.md)
- [Project Charter — Enterprise AI-Powered ITSM & Incident Resolution Platform](01-discovery/project-charter.md)
- [User Personas — Enterprise AI-Powered ITSM Platform](01-discovery/user-personas.md)

---

## 02 · Architecture & Design

System, AI and security architecture, database design, API contracts, folder structure, technology decisions and Architecture Decision Records (ADRs).

_17 documents._

- [AI Architecture — Enterprise AI-Powered ITSM Platform](02-architecture/ai-architecture.md)
- [API Contracts — Enterprise AI-Powered ITSM Platform](02-architecture/api-contracts.md)
- [Database Design — Enterprise AI-Powered ITSM Platform](02-architecture/database-design.md)
- [Recommended Repository Folder Structure](02-architecture/folder-structure.md)
- [Security Architecture — Enterprise AI-Powered ITSM Platform](02-architecture/security-architecture.md)
- [System Architecture — Enterprise AI-Powered ITSM Platform](02-architecture/system-architecture.md)
- [Technology Stack Decision — ADR-001](02-architecture/tech-stack-decision.md)

### 📁 adrs

- [Architecture Decision Records (ADR) Index](02-architecture/adrs/ADR-000-index.md)
- [ADR-002: Database Selection — PostgreSQL](02-architecture/adrs/ADR-002-database-selection.md)
- [ADR-003: ORM Selection — TypeORM](02-architecture/adrs/ADR-003-orm-selection.md)
- [ADR-004: AI Service Communication — Sync REST + Async Message Queue](02-architecture/adrs/ADR-004-ai-communication.md)
- [ADR-005: Authentication — JWT + Refresh Tokens + MFA](02-architecture/adrs/ADR-005-authentication.md)
- [ADR-006: Frontend Selection — React + TypeScript + Vite](02-architecture/adrs/ADR-006-frontend-selection.md)
- [ADR-007: Deployment — Docker Compose + Kubernetes](02-architecture/adrs/ADR-007-deployment.md)
- [ADR-008: Search — PostgreSQL Full-Text Search](02-architecture/adrs/ADR-008-search-selection.md)
- [ADR-009: AI Models — Sentence-Transformers + Scikit-Learn](02-architecture/adrs/ADR-009-ai-models.md)
- [ADR-010: Multi-Tenancy — Shared Schema with RLS](02-architecture/adrs/ADR-010-multi-tenancy.md)

---

## 03 · Development Standards

Coding standards and engineering conventions for the monorepo.

_1 document._

- [Coding Standards — Enterprise AI-Powered ITSM Platform](03-development/coding-standards.md)

---

## 04 · Testing & QA

Test strategy across unit, integration, E2E, AI evaluation and load testing, plus the accessibility audit.

_2 documents._

- [Accessibility Audit Report — AI-Powered ITSM Platform](04-testing/accessibility-audit-report.md)
- [Testing Strategy — Enterprise AI-Powered ITSM Platform](04-testing/test-strategy.md)

---

## 05 · DevOps, CI/CD & Delivery

CI/CD pipeline, deployment guide, monitoring strategy, project plan, release evidence and the remediation plan to 10/10.

_6 documents._

- [CI/CD Pipeline — Enterprise AI-Powered ITSM Platform](05-devops/ci-cd-pipeline.md)
- [Deployment Guide — Enterprise AI-Powered IT Service Management Platform](05-devops/deployment-guide.md)
- [Monitoring Strategy — Enterprise AI-Powered ITSM Platform](05-devops/monitoring-strategy.md)
- [Project Plan & Milestones — Enterprise AI-Powered ITSM Platform](05-devops/project-plan.md)
- [Release Evidence Template](05-devops/release-evidence-template.md)
- [Remediation Plan: 7.5 → 10.0 Overall Score](05-devops/remediation-plan-to-10-10.md)

---

## 06 · Security & Compliance

Security policy, security headers, scan reports and accepted-risk register.

_4 documents._

- [Accepted Security Risks](06-security/accepted-risks.md)
- [Security Headers Verification](06-security/security-headers.md)
- [Security Policy — Enterprise AI-Powered ITSM Platform](06-security/security-policy.md)
- [Security Scan Report — AI-Powered ITSM Platform](06-security/security-scan-report.md)

---

## 07 · User, Admin & Demo Documentation

End-user guide, administrator guide, demo script and the UI/UX design system.

_5 documents._

- [Design System — AI-Powered ITSM Platform](07-documentation/design-system.md)

### 📁 admin-guide

- [Administrator Guide — AI-Powered ITSM Platform](07-documentation/admin-guide/README.md)

### 📁 demo

- [Demo Script — AI-Powered ITSM Platform](07-documentation/demo/demo-script.md)
- [Demo Script — AI-Powered ITSM Platform](07-documentation/demo/README.md)

### 📁 user-guide

- [End-User Guide — AI-Powered ITSM Platform](07-documentation/user-guide/README.md)

---

## 08 · Audit, Quality & Roadmap

Repository inventory, architecture/defect/security/dependency/tenant-isolation/AI/Docker/UI audits, quality scorecard, prioritised roadmap and dated audit evidence.

_34 documents._

- [Repository Inventory (read-only audit)](08-audit/01-repository-inventory.md)
- [Architecture Assessment (read-only audit)](08-audit/02-architecture-assessment.md)
- [File-Level Defect, Security, Missing-Feature & Broken-Functionality Register (read-only audit)](08-audit/03-defect-register.md)
- [Test Execution Report (read-only audit)](08-audit/04-test-execution-report.md)
- [Dependency Audit Report (read-only audit)](08-audit/05-dependency-audit-report.md)
- [Database & Tenant Isolation Report (read-only audit)](08-audit/06-database-tenant-isolation-report.md)
- [AI Implementation Assessment (read-only audit)](08-audit/07-ai-implementation-assessment.md)
- [Docker & Deployment Assessment (read-only audit)](08-audit/08-docker-deployment-assessment.md)
- [UI/UX Assessment (read-only audit)](08-audit/09-ui-ux-assessment.md)
- [Prioritized Implementation Roadmap (read-only audit output)](08-audit/10-prioritized-roadmap.md)
- [Independent Quality Audit Report — ResolveIQ Enterprise](08-audit/audit-report.md)
- [ResolveIQ Enterprise — Read-Only Engineering Audit Summary](08-audit/AUDIT-SUMMARY.md)
- [Quality Evidence Index — 10/10 Audit Mapping](08-audit/evidence-index.md)
- [Independent Quality Scorecard — Honest Self-Audit](08-audit/quality-scorecard.md)

### 📁 agent-audit-2026-12-30

- [ResolveIQ — Existing Feature Audit Report](08-audit/agent-audit-2026-12-30/EXISTING_FEATURE_AUDIT.md)
- [ResolveIQ — Implementation Gap Analysis](08-audit/agent-audit-2026-12-30/IMPLEMENTATION_GAP_ANALYSIS.md)
- [Agent Audit — 2026-12-30](08-audit/agent-audit-2026-12-30/README.md)
- [ResolveIQ — Technical Debt Report](08-audit/agent-audit-2026-12-30/TECHNICAL_DEBT.md)

### 📁 verified-audit-2026-12-30

- [01 — Complete Repository Inventory](08-audit/verified-audit-2026-12-30/01-repository-inventory.md)
- [02 — Architecture Assessment](08-audit/verified-audit-2026-12-30/02-architecture-assessment.md)
- [03 — File-Level Defect Register](08-audit/verified-audit-2026-12-30/03-defect-register.md)
- [04 — Security Vulnerability Register](08-audit/verified-audit-2026-12-30/04-security-vulnerability-register.md)
- [05 — Missing Feature Register](08-audit/verified-audit-2026-12-30/05-missing-feature-register.md)
- [06 — Broken Functionality Register](08-audit/verified-audit-2026-12-30/06-broken-functionality-register.md)
- [07 — Test Execution Report](08-audit/verified-audit-2026-12-30/07-test-execution-report.md)
- [08 — Dependency Audit Report](08-audit/verified-audit-2026-12-30/08-dependency-audit-report.md)
- [09 — Database & Tenant Isolation Report](08-audit/verified-audit-2026-12-30/09-database-tenant-isolation-report.md)
- [10 — AI Implementation Assessment](08-audit/verified-audit-2026-12-30/10-ai-implementation-assessment.md)
- [11 — Docker, Kubernetes, CI/CD & Operations Assessment](08-audit/verified-audit-2026-12-30/11-docker-deployment-assessment.md)
- [12 — UI / UX Assessment](08-audit/verified-audit-2026-12-30/12-ui-ux-assessment.md)
- [13 — Prioritized Remediation Roadmap](08-audit/verified-audit-2026-12-30/13-prioritized-roadmap.md)
- [14 — Honest Eight-Category Quality Scorecard](08-audit/verified-audit-2026-12-30/14-quality-scorecard.md)
- [ResolveIQ Enterprise — Read-Only Engineering Audit: Current State](08-audit/verified-audit-2026-12-30/15-audit-current-state.md)
- [ResolveIQ Enterprise — Verified Read-Only Engineering Audit](08-audit/verified-audit-2026-12-30/README.md)

---

## Need a place to start?

1. **New to the project?** Read the [README](../README.md), then the [Project Charter](01-discovery/project-charter.md).
2. **Setting up locally?** Follow the [Deployment Guide](05-devops/deployment-guide.md) and [CI/CD Pipeline](05-devops/ci-cd-pipeline.md).
3. **Reviewing quality / interview evidence?** Start at the [Audit Summary](08-audit/AUDIT-SUMMARY.md) and [Quality Scorecard](08-audit/quality-scorecard.md).
4. **Working on AI?** Read the [AI Architecture](02-architecture/ai-architecture.md) and the [AI Implementation Assessment](08-audit/verified-audit-2026-12-30/10-ai-implementation-assessment.md).
5. **Contributing code?** Follow the [Coding Standards](03-development/coding-standards.md) and [Test Strategy](04-testing/test-strategy.md).
