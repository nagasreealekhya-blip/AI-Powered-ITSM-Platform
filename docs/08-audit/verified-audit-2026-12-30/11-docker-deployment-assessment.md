# 11 — Docker, Kubernetes, CI/CD & Operations Assessment

## 1. Docker Compose (`docker-compose.yml`) — dev-only, presented as deployable

Verified issues:
- **Unpinned images:** `minio/minio:latest`, `prom/prometheus:latest`, `prom/alertmanager:latest`,
  `grafana/grafana:latest`, `grafana/loki:latest`.
- **Insecure defaults:** Postgres fallback `itsm_pass`, RabbitMQ `guest/guest`, MinIO
  `minioadmin/minioadmin`, Grafana `admin/admin`; CI also falls back to `itsm_pass`.
- **Dev commands:** API `npm run start:dev` + source volume, AI `uvicorn --reload` + volume, web
  `npm run dev`; no production build path.
- **No `restart:` policies** on any service; no API healthcheck.
- **API env mismatch:** compose passes `DATABASE_URL` (+ others) but `validation.ts` requires
  `DATABASE_USER/PASSWORD/NAME` and `configuration.ts` reads `DATABASE_HOST/...` → API fails
  startup validation or connects with defaults. DB healthcheck hardcodes `-U itsm_user -d
  itsm_db`.
- **AI LLM misconfig:** `AI_ENABLE_LLM: "true"` with no `LLM_API_KEY`/`OPENAI_API_KEY` → fallback
  path in every environment; `AI_TRAIN_ON_STARTUP` default true trains synthetic models on boot.
- **Host-exposed datastores:** Postgres/Redis/RabbitMQ/MinIO/Grafana/Jaeger ports published to
  host by default.
- No separate `docker-compose.prod.yml` or profiles; README treats compose as the deployment.

## 2. Dockerfiles & nginx

### `docker/ai.Dockerfile`
- `adduser --disabled-password --geos "" appuser` — invalid flag (`--gecos`), build fails or
  misbehaves depending on base image adduser version.
- `COPY apps/ai/ ./app` with `WORKDIR /app` places package contents under `/app/app/...`
  (`/app/app/app/main.py` for source `apps/ai/app/main.py`), while `CMD ["uvicorn", "app.main:app"]`
  expects `/app/app/main.py` → module import failure.
- `PATH=/root/.local/bin` while running as non-root `appuser`; packages installed with
  `pip install --user` under root are not readable/executable by `appuser` → uvicorn not found or
  package import failure.
- Needs verification once fixed: pinned base image, non-root install to `/home/appuser/.local`,
  copy `apps/ai/app` correctly, healthcheck, no reload.

### `docker/web.Dockerfile`
- `FROM node:18-alpine` builds Vite 8/Vitest 5 project; Vite 8 requires Node 20.19+/22.12+ → build
  failure.
- `RUN sed -i 's/user  nginx;/user appuser;/' /etc/nginx/nginx.conf` (approx.) but nginx image has
  no `appuser` → nginx worker start failure.
- Build depends on `npm run build` which runs `tsc && vite build`; currently fails with 5 TS
  errors (DEF-017).

### `docker/api.Dockerfile`
- `HEALTHCHECK ... http://localhost:3000/health/live` — actual route is `/api/v1/health/live`
  because `main.ts` sets global prefix `api/v1` → container always unhealthy.
- Copies full `node_modules` into runtime (dev dependencies included) despite comment claiming
  production-only.
- Base `node:18-alpine` while CI uses Node 20; unify.
- Build context `.` with no root `.dockerignore` (`.gitignore` contains `/.dockerignore`; only
  `docker/.dockerignore` exists) → host `node_modules`, `.env`, coverage, `.git` can enter build
  context and images.

### `docker/nginx.conf`
- `location /api/ { proxy_pass http://api:3000/; }` trailing slash strips `/api/` →
  `/api/v1/auth/login` forwarded as `/v1/auth/login` → 404 from NestJS.
- `location /health` proxies to API `/health` (actual `/api/v1/health`).
- Server listens on 80 only; no TLS config; HSTS header over HTTP; CSP includes
  `'unsafe-inline'` for scripts/styles.
- No CSRF consideration for cookie auth.

## 3. Kubernetes (`k8s/`)

Base manifests:
- Image tags are unrendered placeholders: `ghcr.io/itsm-platform/itsm-{api,ai,web}:sha-{{GIT_SHA}}`
  — kustomize does not template this; overlays replace with `staging-latest`/`production-latest`
  (mutable tags, not immutable digests). Registry `ghcr.io/itsm-platform` differs from workflow
  push registry `ghcr.io/${{ github.repository_owner }}`.
- API probes hit `/health/live` and `/health/ready`; real paths are `/api/v1/health/*` → pods
  never become Ready.
- `serviceAccountName: itsm-api` referenced; no ServiceAccount manifest observed in `k8s/base`
  (need verify list; if absent pod creation may still succeed with default but RBAC name is
  misleading).
- `kustomization.yaml` `secretGenerator` literals use `${DATABASE_URL}` etc. — kustomize does not
  expand environment variables, so secrets become literal placeholder strings (unusable).
- Staging overlay `k8s/overlays/staging/kustomization.yaml` changes image tags and labels but not
  namespace; base resources pin `namespace: itsm`; staging CD expects namespace `itsm-staging` →
  deploy/rollout mismatch.
- `bases:` and `commonLabels` are deprecated kustomize fields (still work, warn).
- Web deployment sets `VITE_API_URL` as runtime env; Vite bakes `VITE_*` at build time, so this
  has no runtime effect unless using a runtime config injection mechanism.
- No NetworkPolicies, no Ingress TLS/cert-manager manifest, no PodDisruptionBudget for web/AI in
  base (prod has some HPA/PDB/replica patches).
- No CronJobs for backups, heartbeat synthetic monitor, or model retraining jobs.

## 4. CI (`ci.yml`)

Verified issues:
- `lint-frontend` runs `eslint ... --fix` which mutates files in CI instead of checking; also
  `tsc --noEmit` currently fails on the 5 web errors.
- API/web lint fails on Windows CRLF locally; CI likely LF, but `--fix` should still be removed.
- `security-deps` `npm audit` has `continue-on-error: true`; Snyk step `continue-on-error: true`
  and actions pinned to `@master`; no `pip-audit`; no web `npm audit` gate.
- `build-images` uses `push: false`; `security-container` then Trivy-scans
  `docker://ghcr.io/.../itsm-api:sha-...` which was never pushed → scan cannot succeed; only API
  image scanned (not AI/Web); no SBOM.
- No E2E job, no compose integration stack, no migration up/down job, no kustomize/kubeconform
  validation, no secret scan, no coverage enforcement artifact (Vitest/Jest thresholds exist in
  config but no coverage step run in CI config verified).
- `gate` job aggregates listed jobs; since some are non-blocking, gate can be green despite
  security failures; and integration job requires services/DB — verify if it runs (not executed
  here).
- Actions versions/`@master` pinning risk.

## 5. CD (`cd-staging.yml`, `cd-production.yml`)

- Both trigger on `push` to `main` directly, **without depending on CI** (no `workflow_run`,
  no `needs` to CI, no required status check documented) → broken code can deploy.
- Both run `docker/metadata-action` once for `images: ghcr.io/.../itsm-api`, then push API, AI,
  and Web using `steps.meta.outputs.tags` → AI and Web images pushed into the **API repository**,
  overwriting tags (or failing due repo mismatch). Independent tags per service are required.
- `cd-staging.yml` applies `k8s/overlays/staging` (namespace `itsm`) then waits on
  `kubectl rollout status -n itsm-staging` → namespace mismatch → step fails after apply.
- Playwright smoke steps run `npx playwright test` without `npm ci`/browser install →
  cannot run as written.
- `kubectl` used without a setup-kubectl step / kubeconfig secret validation (verify secrets;
  likely missing cluster context setup).
- `cd-production.yml` "approval" job is only `run: echo ...` (relies on external GitHub
  Environments protection that is not defined/documented); deploy is plain `kubectl apply -k`
  (README claims blue/green/rollback <5 min), rollback step merely prints
  `kubectl rollout history` — no rollback execution.
- No post-deploy migration job / rollback of DB migrations; no smoke verification of backend
  endpoints (only Playwright).

## 6. Observability & operations

- Compose includes Prometheus, Alertmanager, Grafana, Loki, Jaeger. Loki has no shipper
  (promtail/fluent-bit/Alloy/Docker plugin) configured → logs never reach Loki.
- Alert rules exist under `infra/prometheus` (verify content); Alertmanager receivers point to
  placeholder email/Slack without secret wiring/evidence of delivery.
- Heartbeat script `scripts/synthetic/heartbeat.js` exists but is not scheduled by cron/CronJob.
- No backup automation/restore evidence (see report 09/22).
- Jaeger OTLP exporter configured via env; not verified end-to-end.

## 7. Prioritized deployment fixes

1. Fix Dockerfiles/nginx + add root `.dockerignore`; align Node 20; remove dev deps from runtime;
   correct health/probe paths; ensure 3 images build from clean checkout and pass container smoke.
2. Make CI authoritative: remove `--fix`, make all security jobs blocking, build+load images for
   Trivy (all 3), add typecheck/build/E2E/migration/kustomize/secret-scan jobs, pin actions.
3. Fix CD gating and image tagging per service; staging namespace/overlay; immutable digests;
   real approval environment; real rollback/blue-green or remove claims.
4. K8s: fix image/registry/probes/secrets (External Secrets/SealedSecrets), staging namespace,
   web runtime config, NetworkPolicies/TLS, CronJobs for heartbeat/backup/retrain.
5. Compose: label dev-only; add prod compose (or Helm) with pinned digests, required secrets,
   healthchecks, restart policies, no exposed datastores; fix env variables and LLM key handling.
6. Observability: add log shipper, test alerts, dashboards for auth/AI/DB; schedule heartbeat.
7. DR: implement and test backup/restore; document RPO/RTO; archive evidence.

## 8. Acceptance criteria

- `docker build` clean for api/ai/web; `docker compose up` reaches healthy for dev profile;
  production compose/k8s manifests render with pinned digests and validated secrets.
- Nginx routes `/api/v1/*` to NestJS; probes pass; browser login works through proxy.
- CI green on clean checkout with blocking security and test gates; all three images scanned.
- Staging deploy succeeds to correct namespace with smoke tests; production requires real
  approval and can roll back automatically/manually with evidence.
- Logs visible in Loki, a test alert delivered to configured receiver, heartbeat schedule runs.

## 9. Score for DevOps/Deployment dimension: 2 / 10

Manifests, workflows, dashboards, and IaC intent exist, but every runtime path verified has a
build/startup/routing/gating defect, production mechanisms are aspirational (echo approval,
rollback printout, overwritten image tags), and there is no backup/restore or real observability
pipeline evidence.
