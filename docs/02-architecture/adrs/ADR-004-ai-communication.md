# ADR-004: AI Service Communication — Sync REST + Async Message Queue

**Status:** Accepted  
**Deciders:** Engineering Lead, AI Lead  
**Date:** 2026-12-27

## 1. Context

The NestJS API needs to communicate with the FastAPI AI microservice for triage, prediction, chatbot, and KB generation. We need low latency for triage but resilience for AI failures.

## 2. Decision

Use **both** sync REST (triage, chatbot, KB generation with 3s timeout + fallback) **and** async RabbitMQ (prediction, anomaly detection, batch evaluation, notifications).

## 3. Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| **Sync REST only** | Simple, low latency for triage | AI failures block ticket creation, no resilience |
| **Async only** | Resilient, decoupled | Higher latency, complex for triage (user waits) |
| **Both (selected)** | Sync for user-facing triage, async for background jobs | More infrastructure (RabbitMQ), two patterns to maintain |

## 4. Consequences

**Positive:**
- Triage responds in < 3s with graceful fallback
- AI failures don't block ticket creation (circuit breaker)
- Background jobs (prediction, anomaly) don't impact user experience
- Easy to swap AI models without touching core API

**Negative / Risks:**
- RabbitMQ adds operational complexity
- Two communication patterns to document and test

## 5. Review Date

2027-06-27
