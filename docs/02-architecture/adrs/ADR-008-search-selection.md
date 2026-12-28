# ADR-008: Search — PostgreSQL Full-Text Search

**Status:** Accepted  
**Deciders:** Engineering Lead  
**Date:** 2026-12-27

## 1. Context

The knowledge base and ticket search need full-text search capabilities. We need relevance ranking, phrase search, and reasonable performance without adding infrastructure complexity.

## 2. Decision

Use **PostgreSQL full-text search** (to_tsvector, plainto_tsquery, ts_rank_cd) with GIN indexes.

## 3. Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| **PostgreSQL FTS (selected)** | No new infrastructure, GIN indexes, good relevance | Less advanced than Elasticsearch, no distributed search |
| Elasticsearch | Advanced search, aggregations, distributed | Additional infrastructure, operational complexity |
| Algolia / SaaS | Managed, easy setup | Cost, data externalization, vendor lock-in |

## 4. Consequences

**Positive:**
- No additional infrastructure
- GIN indexes for performance
- Relevance ranking with ts_rank_cd
- Integrated with existing database

**Negative / Risks:**
- Less advanced than Elasticsearch for complex faceting
- May need Elasticsearch v2 if search demands grow

## 5. Review Date

2027-06-27
