# ADR-006: Frontend Selection — React + TypeScript + Vite

**Status:** Accepted  
**Deciders:** Engineering Lead, Frontend Lead  
**Date:** 2026-12-27

## 1. Context

The frontend needs to be responsive, accessible (WCAG 2.1 AA), type-safe, and performant with a rich component ecosystem.

## 2. Decision

Use **React 18 + TypeScript + Vite** with Tailwind CSS, TanStack Query, and React Hook Form.

## 3. Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| **React + TS + Vite (selected)** | Large ecosystem, type-safe, fast build, React Query | Requires more component library decisions |
| Vue 3 + TS | Simple, good docs | Smaller enterprise ecosystem |
| Angular | Full framework, enterprise-ready | Heavier, steeper learning curve |
| Next.js | Full-stack, SSR | Mixes frontend/backend concerns |

## 4. Consequences

**Positive:**
- Type safety end-to-end (TypeScript)
- Fast dev/build with Vite
- TanStack Query for server state caching
- Tailwind CSS for rapid responsive UI
- Large component library ecosystem

**Negative / Risks:**
- Need to select component library (Headless UI chosen)
- More frontend tooling to maintain

## 5. Review Date

2027-06-27
