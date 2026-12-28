# Deployment Guide — Enterprise AI-Powered IT Service Management Platform

## 1. Supported Deployment Targets

| Target | Orchestrator | Use Case |
|--------|--------------|----------|
| Local development | Docker Compose | Developer inner loop |
| Staging | Docker Compose or K8s | Pre-production validation |
| Production | K8s (managed: EKS/GKE/AKS) or Docker Compose | Live users |

## 2. Prerequisites

- Docker Engine 24+
- Docker Compose v2
- Node 18+, Python 3.11 (for local dev without containers)
- PostgreSQL 15, Redis 7, RabbitMQ 3.12, MinIO (or use Compose)
- GitHub repository with secrets configured (for CI/CD)
- Domain + TLS certificate (production)
- Cloud provider account (for K8s/managed production)

## 3. Local Development (Docker Compose)

```bash
# Clone repo
git clone <repo>
cd "AI-Powered IT Service Management & Incident Resolution Platform"

# Copy environment file
cp .env.example .env.development
# Edit .env.development with local values

# Start all services
docker compose -f docker/compose/docker-compose.yml up -d

# Run migrations
docker compose exec api npm run migration:run

# Seed database (dev only)
docker compose exec api npm run seed

# Access
# API: http://localhost:3000
# Web: http://localhost:5173
# Swagger: http://localhost:3000/api
# MinIO console: http://localhost:9001
# RabbitMQ management: http://localhost:15672
# Grafana: http://localhost:3001
# Prometheus: http://localhost:9090
```

Stop: `docker compose down`

## 4. Environment Variables

Key variables (see `.env.example` for full list):

| Variable | Description | Example |
|----------|-------------|---------|
| NODE_ENV | Environment | development/staging/production |
| PORT | API port | 3000 |
| DATABASE_URL | PostgreSQL connection | postgresql://user:pass@db:5432/itsm |
| REDIS_URL | Redis connection | redis://redis:6379 |
| RABBITMQ_URL | AMQP connection | amqp://user:pass@rabbitmq:5672 |
| MINIO_ENDPOINT | Object storage | minio:9000 |
| MINIO_ACCESS_KEY / MINIO_SECRET_KEY | S3 credentials | — |
| JWT_SECRET | RS256 private key or secret | — |
| JWT_ACCESS_TTL | Access token TTL | 15m |
| JWT_REFRESH_TTL | Refresh token TTL | 7d |
| AI_SERVICE_URL | FastAPI AI service | http://ai:8000 |
| AI_ENABLE_LLM | Enable LLM KB generation | false |
| SMTP_HOST / SMTP_USER / SMTP_PASS | Email | — |
| CORS_ORIGINS | Allowed frontend origins | http://localhost:5173 |
| LOG_LEVEL | Logging level | info |
| TENANT_ISOLATION_ENABLED | RLS enforcement | true |

**Rule:** Production secrets stored in secret manager / GitHub secrets, never in `.env` committed to git.

## 5. Staging Deployment (CI/CD Automatic)

Triggered on every green merge to `main` via `.github/workflows/cd-staging.yml`:

1. Build Docker images (api, ai, web)
2. Push to container registry tagged with git SHA
3. Deploy to staging via Docker Compose/K8s
4. Run migrations
5. Run smoke tests (Playwright)
6. Run load test (k6 baseline)
7. Run DAST (OWASP ZAP)
8. Report results to PR/Slack

Staging URL: `https://staging.itsm.ai`

## 6. Production Deployment (Manual Approval)

Triggered via GitHub Environments `production` requiring approval from Engineering Lead + Product Owner.

### 6.1 Blue/Green Rollout (K8s)

```bash
# Deploy new version (green)
kubectl apply -f k8s/

# Verify health
kubectl rollout status deployment/itsm-api
kubectl get pods -l app=itsm-api

# Smoke tests against production
npx playwright test --config production

# Switch traffic (update Service selector)
# Monitor error rate for 15 min

# If healthy → scale down old (blue), keep as rollback
# If unhealthy → rollback (revert selector) < 5 min
```

### 6.2 Rolling Update (Docker Compose)

```bash
docker compose pull
docker compose up -d --no-deps api ai web  # rolling
docker compose exec api npm run migration:run
```

### 6.3 Rollback Procedure

1. Revert to previous image tag
2. Re-run migrations down (if safe/non-destructive)
3. Verify health checks
4. Notify stakeholders
5. Create incident record + postmortem if P1

**RTO target:** < 5 minutes.

## 7. Database Migrations in Production

```bash
# Run migrations
npm run migration:run

# Rollback (if needed and migration supports down)
npm run migration:revert
```

Rules:
- Migrations must be backward-compatible (expand then contract)
- Test migration + rollback in staging first
- No destructive migrations without manual approval
- Backup database before migration

## 8. TLS / HTTPS

- Obtain certificate (Let's Encrypt or cloud provider)
- Configure Nginx/Ingress TLS termination
- HSTS header: `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- SSL Labs target: A+

## 9. Backup Strategy

| Resource | Frequency | Retention | Method |
|----------|-----------|-----------|--------|
| PostgreSQL | Daily + hourly WAL | 30 days | pg_dump + WAL archiving |
| Redis | Daily | 7 days | RDB snapshot |
| MinIO attachments | Daily | 90 days | mc mirror / versioning |
| RabbitMQ | Config only (rebuild) | — | Export definitions |

Backup restore tested quarterly.

## 10. Scaling

| Component | Method | Trigger |
|-----------|--------|---------|
| API | Horizontal replicas (K8s HPA / Compose scale) | CPU > 70%, memory > 80% |
| AI Service | Horizontal replicas | Inference queue length |
| Database | Read replica + connection pooling | Read CPU > 70% |
| Redis | Cluster (if needed) | Memory > 80% |
| Workers | Scale consumers | RabbitMQ queue depth |

## 11. Post-Deployment Verification Checklist

- [ ] All containers running (no crash loops)
- [ ] `/health/live` and `/health/ready` return 200
- [ ] Swagger/OpenAPI accessible: `/api`
- [ ] Database migrations applied successfully
- [ ] Smoke tests pass (login, create ticket, view list)
- [ ] AI triage endpoint responsive
- [ ] Notifications (email) sending
- [ ] Logs flowing to Loki
- [ ] Metrics flowing to Prometheus
- [ ] Alerts configured and not firing falsely
- [ ] TLS certificate valid (SSL Labs A+)
- [ ] Sentry error tracking active

## 12. Release Notes

Auto-generated from conventional commits. Example:

```
## v1.2.0 - 2026-12-27

### Features
- AI triage suggestions on ticket creation (feat(tickets))
- SLA breach escalation notifications (feat(sla))

### Fixes
- Fix ticket number uniqueness per tenant (fix(tickets))

### Security
- Update vulnerable dependency (chore(deps))
```

---

**Release Manager:** ___________________  **Date:** __________
