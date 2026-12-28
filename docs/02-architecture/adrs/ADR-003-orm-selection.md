# ADR-003: ORM Selection — TypeORM

**Status:** Accepted  
**Deciders:** Engineering Lead, Backend Lead  
**Date:** 2026-12-27

## 1. Context

The NestJS backend needs an ORM for TypeScript type safety, entity management, migrations, and relationship handling.

## 2. Decision

Use **TypeORM** as the ORM for the NestJS backend.

## 3. Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| **TypeORM** | NestJS integration, Active Record pattern, TypeScript first, migrations | Heavier than alternatives, active record can couple domain |
| Prisma | Excellent TypeScript, simple API, migrations | Prisma Client pattern, less NestJS-native integration |
| Raw SQL / pg | Maximum control, no abstraction | No type safety, repetitive boilerplate, harder migrations |

## 4. Consequences

**Positive:**
- TypeScript entity-to-table mapping
- NestJS module integration (@nestjs/typeorm)
- Migration support (up/down)
- Relationship handling (OneToMany, ManyToOne)
- Soft delete support

**Negative / Risks:**
- Active Record pattern couples entities to persistence
- Slightly heavier than Prisma

## 5. Review Date

2027-06-27
