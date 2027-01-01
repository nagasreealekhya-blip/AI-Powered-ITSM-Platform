# Release Checklist — ResolveIQ

Use before tagging a release or deploying to a shared environment.

## Functional

- [ ] `npm run db:setup` completes on a clean database and seed logs demo credentials.
- [ ] `npm run build` passes for shared, API and Web.
- [ ] `npm run test -w @resolveiq/api` → 85/85 (16 suites).
- [ ] `npm run test:web` → 7/7.
- [ ] `node scripts/smoke-test.mjs` → 56/56.
- [ ] `npx playwright test --config apps/web/playwright.config.ts` → all pass.
- [ ] Manual: login as admin, agent and end user; verify nav + row scope.
- [ ] Incident create → AI Analyze → transition → comment (public + internal) → resolve.
- [ ] SLA breach scan creates records/notifications (or wait 60 s).
- [ ] Knowledge article publish → RAG answer with citation → feedback.
- [ ] CMDB relationship → dependency graph renders.
- [ ] Catalog request → approval → fulfilment.
- [ ] Webhook delivery recorded against a test endpoint.
- [ ] Dark mode + mobile drawer checked.

## Security

- [ ] Replace all default JWT secrets with strong random values.
- [ ] Set `CORS_ORIGINS` to the exact frontend origin (no `*`).
- [ ] Confirm `.env` is not committed and no secrets are in the repo (`git grep`).
- [ ] Run `npm audit` and resolve high/critical issues.
- [ ] Verify end user gets 403 on admin resources and only sees own tickets.
- [ ] (Prod) Enable Helmet + throttler; enable Postgres RLS; use secret manager.
- [ ] (Prod) Enable MFA and review audit logs.

## Data & backup

- [ ] Confirm database backups (SQLite file or `pg_dump`) and test a restore.
- [ ] Back up `apps/api/uploads` / object storage.
- [ ] Define retention for audit/outbox/webhook/breach/notification tables.

## Deployment

- [ ] Docker: `docker compose config` validates; `docker compose up --build` healthy.
- [ ] `/health` returns `status: ok` and database `up`.
- [ ] Nginx proxies `/api`, `/health`, `/socket.io`; SPA deep links return `index.html`.
- [ ] HTTPS/TLS terminated (reverse proxy / load balancer) with valid certs.
- [ ] Logs collected; request IDs trace a sample request end-to-end.
- [ ] AI provider reachable OR local fallback confirmed.

## Documentation & handoff

- [ ] README quick start verified from a clean clone.
- [ ] Credentials and first-admin procedure documented.
- [ ] `DEVELOPMENT_PROGRESS.md` and `KNOWN_LIMITATIONS.md` updated.
- [ ] Version bumped (`package.json`), changelog entry added, Git tag created.

## Rollback plan

- Keep the previous image/build artifact and database backup.
- For schema changes, restore the database backup or apply the reverse migration.
- Revert the deployment tag; verify `/health` and login.
