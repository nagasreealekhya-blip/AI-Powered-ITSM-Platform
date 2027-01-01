# Deployment Guide — ResolveIQ

## 1. Docker Compose (simplest production-style deployment)

```bash
cp .env.example .env
# edit JWT_ACCESS_SECRET / JWT_REFRESH_SECRET and AI keys
docker compose up -d --build
docker compose logs -f api
```

Services:

| Service | Port | Notes |
|---|---|---|
| `web` (Nginx + SPA) | `8080` → 80 | Proxies `/api`, `/health`, `/socket.io` to the API |
| `api` (NestJS) | `3001` | Runs entrypoint: Prisma provider switch → generate → push → seed → start |
| `postgres` | `5432` | Persistent `pg_data` volume |
| `redis` | `6379` | Persistent `redis_data` volume (available for queues/scale-out) |
| `ollama` (optional profile) | `11434` | `docker compose --profile local-llm up` |

Open <http://localhost:8080>. On first boot the API seeds the demo dataset (set `RUN_SEED=false` for a clean production start, then create the first admin via a secured seed job).

### Build contexts

Both Dockerfiles expect the **repository root** as context (they copy all workspace manifests and
`packages/shared`). The provided `docker-compose.yml` already sets this.

## 2. Bare-metal / VM (Node + SQLite or external Postgres)

```powershell
# on the server (use a clean path without "&", e.g. C:\apps\resolveiq)
git clone <repo> resolveiq ; cd resolveiq
npm ci
npm run db:setup
npm run build
# run API with a process manager
$env:NODE_ENV="production"; node apps/api/dist/main.js
# serve apps/web/dist with Nginx/IIS and reverse-proxy /api + /socket.io to :3001
```

Linux/systemd example:

```ini
[Service]
WorkingDirectory=/opt/resolveiq/apps/api
EnvironmentFile=/opt/resolveiq/.env
ExecStart=/usr/bin/node dist/main.js
Restart=always
User=resolveiq
```

Build the web app (`npm run build -w @resolveiq/web`) and point Nginx root at `apps/web/dist`, using
`apps/web/nginx.conf` as a reference for the SPA fallback and proxy headers (including WebSocket upgrade).

## 3. Environment for production

- Strong unique `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` (≥ 48 random bytes).
- `DATABASE_URL` → managed PostgreSQL with TLS; run `prisma migrate deploy` (create migrations from the schema).
- `CORS_ORIGINS` → exact frontend origin(s), never `*`.
- Put secrets in a manager (Vault / Key Vault / Secrets Manager), not `.env` in the image.
- Set `AI_PROVIDER` and keys; the local engine remains the fallback.
- Configure SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`,
  `EMAIL_NOTIFICATIONS_ENABLED`) for real email delivery; without `SMTP_HOST` mail uses a safe in-memory JSON
  transport. Object storage (S3/MinIO) is still future work for durable attachments.

## 4. PostgreSQL migration path

The committed schema uses `provider = "sqlite"`. For a permanent Postgres deployment:

1. Change the provider to `postgresql` in `apps/api/prisma/schema.prisma` (the Docker entrypoint does this automatically).
2. `npx prisma migrate dev --name init` to create the baseline migration.
3. Commit `prisma/migrations`; use `prisma migrate deploy` in production.
4. (Optional) enable `pgvector` and switch the AI retrieval to embeddings; add RLS policies.

## 5. Backups

- **SQLite**: back up `apps/api/prisma/resolveiq.db` (use the SQLite `.backup` command or stop writes).
- **Postgres**: scheduled `pg_dump` to encrypted storage; periodically test restores.
- **Attachments**: back up `apps/api/uploads` (or the S3/MinIO bucket).
- Keep `.env`/secrets backed up separately in the secret manager.

## 6. Observability

- Structured request logs + `x-request-id`; Nest logs to stdout (collect with Docker logging/Loki).
- `/health` reports database connectivity for load-balancer checks.
- Recommended additions: Prometheus metrics (`/metrics`), OpenTelemetry tracing, and Grafana dashboards.
- The outbox + webhook tables provide integration audit and retry visibility.

## 7. Upgrade procedure

```bash
git pull
npm ci
npm run build
npx prisma migrate deploy --schema apps/api/prisma/schema.prisma   # or: prisma db push
# restart api and web containers/services
```

Check `docs/RELEASE_CHECKLIST.md` before promoting.
