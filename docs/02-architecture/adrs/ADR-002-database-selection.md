# ADR-002: Database Selection — PostgreSQL

**Status:** Accepted  
**Deciders:** Engineering Lead, Architecture Review Board  
**Date:** 2026-12-27

## 1. Context

The ITSM platform requires a relational database for ticket management, SLA tracking, audit logging, and multi-tenant data isolation. We need ACID compliance, complex queries, JSONB for flexible data, and strong tooling.

## 2. Decision

Use **PostgreSQL 15** as the primary relational database.

## 3. Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| **PostgreSQL 15** | ACID, JSONB, full-text search, mature, excellent tooling, RLS for multi-tenancy | Slightly more complex than MySQL for simple use cases |
| MongoDB | Flexible schema, easy horizontal scaling | No ACID across documents, weaker query capabilities for relational data, weaker audit support |
| MySQL | Mature, widely supported, good performance | Weaker JSONB support, no native full-text search as strong as PG, no RLS |

## 4. Consequences

**Positive:**
- ACID compliance for ticket state transitions
- JSONB for AI suggestions, metadata, form schemas
- Full-text search for knowledge base and ticket search
- Row Level Security for multi-tenant isolation
- Mature migration tooling (TypeORM/Prisma)

**Negative / Risks:**
- Vertical scaling limits for extreme write volumes (mitigated by read replicas)
- Connection pool management (mitigated by PgBouncer)

## 5. Review Date

2027-06-27 (6 months)
