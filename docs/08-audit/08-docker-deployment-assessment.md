# Docker & Deployment Assessment (read-only audit)

## Scope

`docker-compose.yml`, `docker/api.Dockerfile`, `docker/ai.Dockerfile`, `docker/web.Dockerfile`, `docker/nginx.conf`, `k8s/`, `.github/workflows/ci.yml`, `.github/workflows/cd-staging.yml`, `.github/workflows/cd-production.yml`.

## docker-compose.yml — local development only (NOT production)

The compose file is explicitly a local-development stack. It must not be used as production configuration.

### Findings

| # | Issue | Severity | Detail |
|---|-------|----------|--------|
| D-1 | Unpinned images | High | `minio:latest`, `prom/prometheus:latest`, `prom/alertmanager:latest`, `grafana/grafana:latest`, `grafana/loki:latest` — `latest` can change underneath deployments |
| D-2 | Default MinIO credentials | High | `MINIO_ROOT_USER: minioadmin`, `MINIO_ROOT_PASSWORD: minioadmin` (fallbacks) |
| D-3 | RabbitMQ guest credentials | High | `RABBITMQ_DEFAULT_USER: guest`, `RABBITMQ_DEFAULT_PASS: guest` (fallbacks); `guest` user has full access |
| D-4 | Dev command on API | Medium | API runs `npm run start:dev` (`nest start --watch`) with host volume mount `./apps/api:/usr/src/app` |
| D-5 | Reload on AI service | Medium | `uvicorn ... --reload` (auto-reload, not production ASGI) |
| D-6 | Dev server on frontend | Medium | Web runs `npm run dev -- --host` (Vite dev server, not static production build) |
| D-7 | No restart policies | Medium | No `restart:` defined on any service |
| D-8 | Hardcoded DB healthcheck | Medium | `pg_isready -U itsm_user -d itsm_db` hardcodes user/db instead of using env vars |
| D-9 | `AI_ENABLE_LLM=true` | Medium | Set in Compose but no LLM provider API key configured |
| D-10 | No API healthcheck | Medium | No readiness/liveness probe on the API service |
| D-11 | No separate prod compose | Low | Single compose serves dev only; no `docker-compose.prod.yml` |

### Dockerfiles

Claimed multi-stage, non-root. **Not verified by build** (builds not executed in this read-only audit). Should be tested independently of dev volumes.

## Kubernetes

- `k8s/base/`: deployments for api, ai, web; ingress; namespace; kustomization.
- `k8s/overlays/staging/`: replica overrides.
- `k8s/overlays/production/`: replica overrides, HPA (api, ai), PDB (api, web), kustomization.
- Resource limits **not visible** in base deployment manifests (should be verified).
- No network policies, no pod security standards, no secret management visible (should use sealed secrets / external secrets operator).

## CI/CD (`.github/workflows/`)

### `ci.yml`
- Triggers on push/PR to `main`, `develop`.
- Stages: lint-backend, lint-frontend, lint-ai, test-backend, test-frontend, test-ai, integration-backend, build-images, security-deps, security-container, gate.
- Uses `npm ci` with lockfiles (good).
- Backend/integration tests spin up `postgres:15` and `redis:7-alpine` service containers and run migrations.
- Security: `npm audit --audit-level=high` (continue-on-error), Snyk (requires `SNYK_TOKEN`), Trivy container scan on built image (`exit-code: '1'`).
- **Not verified passing.** No CI badges in README, no artifacts showing green runs.

### `cd-staging.yml` / `cd-production.yml`
- Present but **deployment never verified**. README claims auto-deploy staging on main and production rollback `< 5 min`; no deploy logs, smoke test results, or rollback evidence exist.

## Required (W6/W7 — DevOps and production readiness)

- [ ] Pin all image versions/digests in compose; create `docker-compose.prod.yml` separate from dev.
- [ ] Replace default MinIO/RabbitMQ credentials with generated secrets (no fallbacks in prod).
- [ ] API: `start:prod` (`node dist/main`), no dev volume mounts in prod.
- [ ] AI: production ASGI command without `--reload` (e.g., `uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4`).
- [ ] Frontend: `nginx` serving static `vite build` output, not Vite dev server.
- [ ] Add `restart: unless-stopped` (or K8s equivalents) to services.
- [ ] DB healthcheck uses configured `POSTGRES_USER`/`POSTGRES_DB` env vars.
- [ ] Add API `/health`, `/ready`, `/live` readiness/liveness probes.
- [ ] Verify `docker build` for api, ai, web independently of dev volumes.
- [ ] Add Trivy/Snyk scanning to CI with results committed or documented.
- [ ] Verify K8s resource limits, PDBs, HPAs; add network policies + pod security standards.
- [ ] Demonstrate staging deployment + smoke tests + rollback before release.
