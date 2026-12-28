# CI/CD Pipeline — Enterprise AI-Powered ITSM Platform

## 1. Pipeline Philosophy

**"If it's not tested, scanned, and deployed through CI/CD, it doesn't exist."**

Every change to `main` flows through: lint → unit tests → integration tests → build → security scan → container build → deploy to staging → smoke tests → (manual approval) → deploy to production.

## 2. Pipeline Stages (GitHub Actions)

### CI Pipeline (`.github/workflows/ci.yml`) — runs on every PR + push to main

| Stage | Job | Tool | Pass Criteria |
|-------|-----|------|---------------|
| Lint | Backend | ESLint + Prettier (NestJS) | 0 errors |
| Lint | Frontend | ESLint + Prettier + TypeScript | 0 errors |
| Lint | AI service | flake8 / ruff + black | 0 errors |
| Type-check | Backend | `tsc --noEmit` | 0 errors |
| Type-check | Frontend | `tsc --noEmit` | 0 errors |
| Unit tests | Backend | Jest | Pass; coverage ≥ 70% |
| Unit tests | Frontend | Vitest + RTL | Pass; coverage ≥ 60% |
| Unit tests | AI | pytest | Pass |
| Integration tests | Backend | Supertest + test DB | Pass |
| Build | Backend | `npm run build` | Artifact produced |
| Build | Frontend | `vite build` | Artifact produced |
| Build | AI | Docker image | Image built |
| Security scan | Deps | Snyk + npm audit | 0 critical/high |
| Security scan | Container | Trivy | 0 critical/high |
| SAST | Code | SonarQube / eslint-plugin-security | 0 critical/high |

**CI must be green before merge.** Merge requires: 1 peer approval + green CI.

### CD Staging (`.github/workflows/cd-staging.yml`) — on merge to main

| Stage | Job | Tool | Pass Criteria |
|-------|-----|------|---------------|
| Deploy | API + AI + Web | Docker Compose on staging VM/K8s | Deploy succeeds |
| Smoke tests | Critical paths | Playwright (P0 ACs) | All pass |
| Load test | Baseline | k6 (5 min, 100 users) | p95 < 500ms, 0% 5xx |
| Security DAST | Staging | OWASP ZAP baseline | 0 high |

Staging is auto-deployed on every green main merge.

### CD Production (`.github/workflows/cd-production.yml`) — manual approval

| Stage | Job | Tool | Pass Criteria |
|-------|-----|------|---------------|
| Approval | Manual | GitHub Environments | Prod approver signs off |
| Deploy | Blue/green or rolling | K8s / Compose | Health checks pass |
| Smoke tests | Production | Playwright | All pass |
| Rollback | Auto | On health failure | Rollback < 5 min |

Production deployment requires explicit approval from Engineering Lead + Product Owner.

## 3. Environment Promotion

```
dev (local, Docker Compose)
   │  feature branch → PR → CI green → merge to main
   ▼
staging (auto-deploy on main merge)
   │  smoke + load + DAST pass
   ▼
production (manual approval gate)
   │  blue/green rollout, monitoring verified
   ▼
users
```

## 4. Docker Strategy

### Multi-stage builds (example API)

```dockerfile
# Stage 1: Build
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Runtime (distroless, non-root)
FROM node:18-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
USER appuser
EXPOSE 3000
CMD ["node", "dist/main"]
```

**Rules:**
- Non-root user in all containers
- No secrets in images (env at runtime)
- Health check `HEALTHCHECK` in every Dockerfile
- Images tagged with git SHA + `latest`
- Image scanned with Trivy before push

### Docker Compose (dev/staging)

Services: api, ai, web, postgres, redis, rabbitmq, minio, (prometheus, grafana, loki, jaeger)

## 5. Database Migrations in CI/CD

- Migrations run automatically on deploy (before app starts)
- Migration must be backward-compatible (expand/contract pattern)
- Rollback scripts tested in staging
- No destructive migrations without manual approval

## 6. Rollback Strategy

- **Application rollback:** Revert to previous image tag (blue/green or rolling)
- **Database rollback:** Run `down` migration (only for non-destructive changes)
- **Trigger:** Health check failure, smoke test failure, error rate spike > 1%
- **RTO target:** < 5 minutes

## 7. Artifact & Release Management

- Container images: GitHub Container Registry (ghcr.io) or Docker Hub
- Tagging: `sha-<git-sha>`, `v<semver>`, `latest` (staging only)
- Release notes: Auto-generated from conventional commits
- Changelog: `CHANGELOG.md` (Keep a Changelog format)

## 8. Pipeline Configuration (Conventional Commits)

Commit format: `type(scope): subject`

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`, `ci`, `build`, `revert`

Semantic release bumps version based on commit types:
- `fix` → patch
- `feat` → minor
- `feat!` or `BREAKING CHANGE:` → major

## 9. Required Secrets (GitHub)

| Secret | Purpose |
|--------|---------|
| STAGING_HOST | Staging server SSH/connection |
| STAGING_SSH_KEY | Deploy key |
| PROD_HOST | Production server |
| PROD_SSH_KEY | Deploy key |
| DOCKER_REGISTRY_TOKEN | Push images |
| SNYK_TOKEN | Dependency scanning |
| SENTRY_DSN | Error tracking (release tracking) |
| DB_PASSWORD_STAGING / PROD | Database passwords |
| JWT_PRIVATE_KEY | Signing key |
| AI_API_KEY | AI provider key |

## 10. Pipeline Failure Handling

- Failed CI: PR blocked, notification to Slack/Teams, author assigned to fix
- Failed staging deploy: rollback auto, alert to on-call
- Failed production deploy: manual rollback, incident declared, postmortem if P1

---

**DevOps Lead:** ___________________  **Date:** __________
