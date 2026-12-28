# Architecture Decision Records (ADR) Index

## Purpose

ADRs capture significant architectural decisions, the context, options considered, and the rationale. They provide audit evidence for engineering quality and help future maintainers understand *why* the system was built this way.

## ADR List

| ID | Title | Status | Date |
|----|-------|--------|------|
| ADR-001 | Technology Stack Selection | Accepted | 2026-12-27 |
| ADR-002 | Database Selection: PostgreSQL | Accepted | 2026-12-27 |
| ADR-003 | ORM: TypeORM | Accepted | 2026-12-27 |
| ADR-004 | AI Communication: sync REST + async message queue | Accepted | 2026-12-27 |
| ADR-005 | Authentication: JWT + refresh + MFA | Accepted | 2026-12-27 |
| ADR-006 | Frontend: React + TypeScript + Vite | Accepted | 2026-12-27 |
| ADR-007 | Deployment: Docker Compose + Kubernetes | Accepted | 2026-12-27 |
| ADR-008 | Search: PostgreSQL full-text | Accepted | 2026-12-27 |
| ADR-009 | AI models: sentence-transformers + scikit-learn | Accepted | 2026-12-27 |
| ADR-010 | Multi-tenancy: shared schema with RLS | Accepted | 2026-12-27 |

## ADR Template

Each ADR file (`ADR-NNN-title.md`) contains:

```
# ADR-NNN: Title

**Status:** Proposed / Accepted / Superseded / Deprecated  
**Deciders:** Engineering Lead, Architecture Review Board  
**Date:** YYYY-MM-DD  

## 1. Context
What issue are we addressing?

## 2. Decision
What did we decide?

## 3. Alternatives Considered
| Option | Pros | Cons |
|--------|------|------|

## 4. Consequences
Positive and negative outcomes.

## 5. Review Date
When to revisit.
```

**Convention:** ADRs are immutable. To change a decision, write a new ADR with status `Supersedes: ADR-NNN`.

---

**Maintainer:** Engineering Lead
