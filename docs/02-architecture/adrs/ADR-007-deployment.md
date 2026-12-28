# ADR-007: Deployment — Docker Compose + Kubernetes

**Status:** Accepted  
**Deciders:** DevOps Lead, Engineering Lead  
**Date:** 2026-12-27

## 1. Context

The platform needs reproducible deployment across dev, staging, and production with horizontal scaling, health checks, and rollback capability.

## 2. Decision

Use **Docker Compose** for dev/staging and **Kubernetes (managed)** for production, with Kustomize for environment overlays.

## 3. Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| **Docker Compose + K8s (selected)** | Simple dev, scalable prod, Kustomize overlays | Two deployment patterns |
| Docker Compose only | Simple, single tool | No horizontal scaling, no self-healing |
| K8s only | Scalable, self-healing | Complex for dev, overkill for small team |
| ECS/EC2 | Managed, AWS-native | Less portable, vendor lock-in |

## 4. Consequences

**Positive:**
- Docker Compose for fast dev inner loop
- K8s for production with HPA, PDB, rolling updates
- Kustomize for environment-specific configs
- Health checks and liveness/readiness probes
- Non-root containers, minimal base images

**Negative / Risks:**
- Two deployment patterns to document
- K8s learning curve for team

## 5. Review Date

2027-06-27
