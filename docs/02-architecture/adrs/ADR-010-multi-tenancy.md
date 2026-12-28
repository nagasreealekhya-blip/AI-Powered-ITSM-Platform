# ADR-010: Multi-Tenancy — Shared Schema with RLS

**Status:** Accepted  
**Deciders:** Engineering Lead, Security Lead  
**Date:** 2026-12-27

## 1. Context

The platform needs to support multiple tenants with data isolation. Each tenant's tickets, users, and data must be isolated from other tenants.

## 2. Decision

Use **shared schema with Row Level Security (RLS)** — single PostgreSQL database, tenant_id on all transactional tables, RLS policies enforced at database level.

## 3. Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| **Shared schema + RLS (selected)** | Simple, cost-effective, easy cross-tenant reporting | Requires careful RLS policy management, single point of failure |
| Separate DB per tenant | Maximum isolation, easy per-tenant backups | Expensive, complex operations, no cross-tenant reporting |
| Shared schema, app-level filtering | Simple, no DB features | Easy to forget filter, security risk |

## 4. Consequences

**Positive:**
- Cost-effective (single database)
- Easy cross-tenant reporting and analytics
- RLS enforced at database level (defense in depth)
- Simple backup and restore

**Negative / Risks:**
- RLS misconfiguration risk (mitigated by tests)
- Noisy neighbor potential (mitigated by read replicas)
- Single database failure affects all tenants (mitigated by HA)

## 5. Review Date

2027-06-27
