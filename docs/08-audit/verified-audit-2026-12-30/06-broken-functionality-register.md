# 06 — Broken Functionality Register

## Verified broken (executed or deterministically proven by config/code)

| ID | Area | Symptom | Evidence | Defect |
|---|---|---|---|---|
| BRK-01 | API auth (all protected routes) | Browser requests are unauthenticated; `JwtStrategy` cannot read HttpOnly cookies; frontend sends no Authorization header | `jwt.strategy.ts:10`; `apps/web/src/lib/api.ts:18-24`; `auth.tsx` | DEF-002 |
| BRK-02 | API authorization | Users with required permissions still get 403 because `permissions` is dropped from `req.user`; tenantId is undefined in services | `jwt.strategy.ts:17-23`; `permissions.guard.ts`; `incidents.service.ts` | DEF-001 |
| BRK-03 | Token refresh | Frontend never sends `refreshToken`; endpoint requires body token and ignores cookie; even with token, stored hash not checked | `auth.controller.ts:172-173`; `auth.service.ts:217-270` | DEF-002/012 |
| BRK-04 | Logout | Guarded by `JwtAuthGuard`; cookie-only client gets 401 and cannot clear/revoke session | `auth.controller.ts:206-220` | DEF-002 |
| BRK-05 | Web build / typecheck | `tsc --noEmit` fails with 5 errors (`ShieldAlert`, `setError` x2, `Card` x2); `npm run build` fails | Executed `tsc --noEmit` exit 2 | DEF-017 |
| BRK-06 | Database migrations | `typeorm migration:run` without `-d` exits 1; no data-source file; both documented migration steps fail | Executed `typeorm/cli.js migration:show` -> `-d required`; package.json:21 | DEF-006 |
| BRK-07 | API startup under Compose | Joi requires `DATABASE_USER/PASSWORD/NAME`; Compose provides only `DATABASE_URL`; `.env.example` uses `DB_*`; ConfigModule ignores `.env.development` | `validation.ts`, `configuration.ts`, `.env.example`, `docker-compose.yml` | DEF-005 |
| BRK-08 | README quick-start | `cp .env.example .env.development` not loaded; `npm run migration:run` fails; `cd apps/web && npm test` has no `test` script; root workspace scripts have no `workspaces` field; `apps/ai` has no package.json | `README.md:56-103`, root `package.json`, `apps/web/package.json` | DEF-018, 005, 006 |
| BRK-09 | Frontend container | Web Dockerfile `node:18` incompatible with Vite 8; `appuser` nginx user missing; build fails if tsc errors remain | `web.Dockerfile:8,28`; `apps/web/package.json` deps | DEF-007/017 |
| BRK-10 | AI container | `adduser --geos` invalid; source copied to `/app/app` -> `app.main:app` cannot resolve; `PATH=/root/.local/bin` unreadable by `appuser` | `ai.Dockerfile:31,34,37,46` | DEF-007 |
| BRK-11 | Nginx routing | `proxy_pass http://api:3000/;` strips `/api/` -> 404 for all API calls via web proxy; `/health` route also wrong | `docker/nginx.conf:24,38-39`; `main.ts:66` | DEF-007 |
| BRK-12 | API healthchecks/K8s probes | Dockerfile/probes hit `/health/live`/`/health/ready`; actual routes are `/api/v1/health/*` | `api.Dockerfile:38`; `k8s/base/api-deployment.yaml`; `main.ts:66` | DEF-007/020 |
| BRK-13 | CI pipeline | `lint-frontend` runs tsc which fails (BRK-05); Trivy scans unpushed image; CD image tags overwrite; staging rollout targets nonexistent namespace; smoke tests lack deps | `.github/workflows/ci.yml:50,271`; `cd-staging.yml:80-84` | DEF-008/017/020 |
| BRK-14 | AI triage for real tenants | Only synthetic `tenant-1`/`tenant-2` have trained models; any other tenant returns fallback with empty suggestions | `training_service.py:104`; `model_registry.py:get_or_train`; `triage.py:76-90` | DEF-016 |
| BRK-15 | AI tests (local env) | pytest collection errors for all 6 test files (missing `sentence_transformers`, `sklearn` etc. in local Python 3.15; no `.venv`) | Executed `python -m pytest tests -q` | DEF-016/029 |
| BRK-16 | Rate limiting | No guard registered -> 100/60s limit never enforced | grep `ThrottlerGuard` in `apps/api/src` = 0 matches | DEF-014 |
| BRK-17 | Virus scanning | `scanForViruses()` always returns `'clean'` | `attachments.service.ts:123-128` | DEF-015 |
| BRK-18 | Integration/E2E suites | Not executed in audit; integration tests require real DB and duplicate suites exist in both `src/test/integration` (8) and `test/integration` (9); no coverage artifacts fresh | see `07-test-execution-report.md` | DEF-026 |
| BRK-19 | Migrations down() | `1735297000000-ITSMDomainSchema.ts:677,679` drops `kb_articles` twice; fragile drop order (FK-dependent tables dropped in listed order; `ticket_audit` etc. okay but duplicate is bug) | lines 677/679 | DEF-006 |
| BRK-20 | Registration | Always assigns hardcoded tenant UUID default; fails if that tenant row doesn't exist; response returns empty tokens (works only for MFA-less register flow unimplemented) | `auth.service.ts:87, 676-685` | DEF-013 |

## Unverified / not executable in this read-only environment (must NOT be claimed working)

- Full `docker compose up` end-to-end (Docker daemon unavailable; env config broken regardless).
- Kubernetes deploy/rollout (no cluster, placeholder manifests).
- `npm run build` for API/Web (Web already known to fail tsc; API build not run in read-only audit, although `tsc --noEmit` passes).
- Database integration tests, Playwright E2E, k6 load tests, ZAP scan, backup/restore, AI evaluation.
- CI workflow run on GitHub (no evidence of green run in repo).
- Notification delivery (email/webhook), RabbitMQ event flow, MinIO upload/download, SLA worker.
- Observability data flow (Loki/Prometheus/Alertmanager/Jaeger delivery).
