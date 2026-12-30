# 03 — File-Level Defect Register

Format per finding: **ID | Severity | Exact location | Root cause | Business impact | Recommended solution | Acceptance criteria | Required test evidence**

Severity: Critical (release blocker / data breach / complete feature failure), High, Medium, Low.

---

## P0 — Critical release blockers

### DEF-001 | Critical | `apps/api/src/modules/auth/strategies/jwt.strategy.ts:17-23`
**Root cause:** `validate(payload)` returns only `{ id, email, roles: payload.roles }`. The JWT payload includes `tenantId`, `permissions`, and `roles`, but the strategy discards `tenantId` and `permissions`, and converts roles to strings while services expect role objects (`user.roles.some(r => r.name === 'requester')`, `r.permissions...` in `incidents.service.ts:181-192, 224-232, 256-275`).
**Business impact:** Every permission-protected route returns 403 (`PermissionsGuard` sees `user.permissions === []`); tenant-scoped services receive `user.tenantId === undefined`; requester/global-read RBAC checks silently evaluate false, weakening authorization and breaking listing/filtering. The API is effectively unusable after login.
**Recommended solution:** Return `{ id, email, tenantId: payload.tenantId, roles: payload.roles, permissions: payload.permissions }` (or load fresh roles/permissions from DB on each request and fail closed if missing). Standardize request-user type and align guards/services to it (either string roles + separate permissions array or full objects, not both).
**Acceptance criteria:** JWT validation rejects tokens missing `sub/tenantId`; `req.user` has typed `tenantId`, `permissions[]`, `roles[]`; `PermissionsGuard` passes for a user with the required permission; tenant-scoped handlers always receive a non-empty tenantId.
**Required test evidence:** Unit tests for `JwtStrategy.validate`; integration test: login -> `GET /api/v1/incidents` returns 200 for admin/technician and 200 (own-only) for requester; 403 for missing permission; regression test that requester cannot see another requester's ticket.

### DEF-002 | Critical | `jwt.strategy.ts:10`; `apps/api/src/modules/auth/auth.controller.ts:66-190`; `apps/web/src/lib/api.ts:18-24`; `apps/web/src/lib/auth.tsx:37-50, 60-72, 124`
**Root cause:** Backend sets access/refresh tokens as HttpOnly cookies (`auth.controller.ts:72,80,140,148`) but `JwtStrategy` extracts tokens only via `ExtractJwt.fromAuthHeaderAsBearerToken()`. Frontend sends `credentials: "include"` and never sets an `Authorization` header. No cookie-parser / cookie extractor exists; `POST /auth/refresh` reads `dto.refreshToken` from the body (line 173) while the frontend never stores or sends a refresh token. `POST /auth/logout` is guarded by `JwtAuthGuard`, which cannot authenticate the cookie-only browser request.
**Business impact:** In the real browser flow every protected API call returns 401; session validation on mount (`/auth/me`), ticket pages, logout, and token refresh fail. This is a complete auth-flow break.
**Recommended solution:** Choose one mechanism. Recommended: HttpOnly cookies with `cookie-parser`, a cookie JWT extractor, CSRF protection for state-changing routes, refresh endpoint reading `refresh_token` cookie, and logout clearing cookies without requiring a valid access token (or accepting expired access with valid refresh). Update frontend and tests accordingly.
**Acceptance criteria:** Browser login sets cookies; `/api/v1/auth/me` authenticated by cookie alone returns profile; refresh rotates using cookie and sets new cookies; logout clears cookies and revokes session; no token in localStorage; CSRF token enforced on mutations.
**Required test evidence:** Integration test using supertest agent with cookie jar: login -> me -> refresh -> logout -> me=401. Playwright E2E covering login and protected navigation without bearer headers. CSRF test (missing/invalid token rejected).

### DEF-003 | Critical | `apps/api/src/modules/incidents/incidents.service.ts:211-243, 246-335, 376-410, 413-465`; other module services
**Root cause:** `findOne()`, `update()`, `addComment()`, and `uploadAttachment()` load tickets with `where: { id }` only; no `tenantId` predicate and no post-load `ticket.tenantId === user.tenantId` check. Similar ad-hoc patterns exist across other modules (catalog, changes, kb, problems, etc. — spot-checked; all rely on optional manual filters).
**Business impact:** Cross-tenant IDOR: any authenticated user with the right permission who guesses/obtains a UUID can read, update, comment on, or attach files to another tenant's ticket. `update()` also allows changing assignee/priority/category to IDs from another tenant (only priority lookup filters tenant; assignee/category not validated). Combined with DEF-001/002 this is a P0 data isolation failure.
**Recommended solution:** Enforce tenancy at three layers: (a) PostgreSQL RLS (DEF-004); (b) request-scoped tenant context/repository abstraction that requires tenantId; (c) explicit tenant predicates + post-load assertions in every service method. Validate referenced IDs (assignee, category, priority) belong to the same tenant. Add `tenant_id` to child tables (ticket_comments, ticket_attachments, ticket_audit) or enforce through parent joins in RLS.
**Acceptance criteria:** No query on tenant-owned tables without tenant scope; attempting cross-tenant read/update/comment/upload returns 404/403; all FK references validated against same tenant; cross-tenant tests fail closed at both app and DB layers.
**Required test evidence:** Automated cross-tenant suite: create tenant A + B data, authenticate as tenant A, attempt GET/PATCH/comment/attachment against tenant B ids -> 404/403; direct DB query as runtime role returns 0 rows; test assignee/category from other tenant rejected.

### DEF-004 | Critical | `apps/api/src/database/migrations/1735296000000-InitialSchema.ts`, `1735297000000-ITSMDomainSchema.ts`; `apps/api/src/**` (no tenant context)
**Root cause:** Neither migration contains `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, or `CREATE POLICY`. No `AsyncLocalStorage`/request-scoped tenant context exists (grep: 0 matches for `SET LOCAL`, `set_config`, `app.tenant`, `AsyncLocalStorage`). All isolation is application-level and incomplete.
**Business impact:** A single missed WHERE clause (DEF-003) exposes cross-tenant data; any direct DB client using the app role, compromised service, or background job can read/write all tenants; fails enterprise/regulatory multi-tenant requirement and security claims in docs.
**Recommended solution:** Add a dedicated migration: enable + force RLS on every tenant-owned table (tenants, users, roles tenant-scoped, user_roles, audit_logs, tickets, ticket_comments/attachments/audit, sla_*, problems, known_errors, links, kb_*, services, service_requests, change_*, notifications, webhooks, analytics, etc.). Policies: `USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)` for SELECT/UPDATE/DELETE and `WITH CHECK` for INSERT/UPDATE. Handle nullable/shared system roles explicitly. Add request middleware/interceptor that runs each request (and background job) in a transaction/query runner that sets `SET LOCAL app.current_tenant_id`. Use a non-owner runtime DB role (RLS bypassed by table owners/superusers by default).
**Acceptance criteria:** `SELECT relrowsecurity, relforcerowsecurity FROM pg_class` true for all tenant-owned tables; runtime role cannot read/write other tenant rows even with raw SQL; request-scoped context set for HTTP and background jobs; migration up/down/up clean; RLS tests run under the actual production role.
**Required test evidence:** Migration test on empty DB; cross-tenant denial tests at repository and raw-SQL level using runtime role (not superuser); test that missing tenant context yields zero rows or error; worker/job test proving tenant context propagation.

### DEF-005 | Critical | `apps/api/src/config/validation.ts:10-15`; `apps/api/src/config/configuration.ts:13-19`; `.env.example:15-19`; `docker-compose.yml:108-133`
**Root cause:** Three inconsistent env contracts. Joi validation requires `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME`; `configuration.ts` reads `DATABASE_HOST/USER/PASSWORD/NAME`; `.env.example` defines `DB_HOST/DB_PORT/DB_USER/DB_PASSWORD/DB_NAME`; Compose passes only `DATABASE_URL` to `api` (and `ai`). `ConfigModule.forRoot()` has no `envFilePath` (defaults to `.env`), while README tells users to copy `.env.example` to `.env.development`. No `DATABASE_SSL` in validation; `REDIS_URL`/`RABBITMQ_URL` required but not all local flows provide.
**Business impact:** API fails startup validation (missing required vars) or starts with wrong DB host/empty password (configuration defaults) under Compose/local README flow. `docker compose up` cannot produce a working stack. `.env.development` is ignored by `ConfigModule`.
**Recommended solution:** One schema: decide canonical names (`DATABASE_HOST/PORT/USER/PASSWORD/NAME`, or a parsed `DATABASE_URL`); update `configuration.ts`, `validation.ts`, `.env.example`, Compose, seed, CI, k8s; configure `ConfigModule` envFilePath per NODE_ENV; remove insecure defaults; validate all consumed variables (including JWT length, MinIO, CORS). Fail fast with clear errors.
**Acceptance criteria:** `docker compose up` gives healthy API; `npm run start` works from `.env.development`; missing/weak secret fails startup with clear message; validation unit tests for required/invalid values; no unused/mismatched env keys.
**Required test evidence:** Config validation unit tests; startup smoke test with valid/invalid env; Compose integration startup log; CI uses same variable names.

### DEF-006 | Critical | `apps/api/package.json:21`; `apps/api/scripts/seed.ts:305-315`; no `data-source.ts`/`ormconfig`
**Root cause:** `"migration:run": "npx typeorm migration:run"` has no `-d <dataSource>`; TypeORM 0.3 CLI requires `-d` (verified: `node node_modules/typeorm/cli.js migration:show` exits 1: `-d, --dataSource ... [required]`). No DataSource file exists; only `seed.ts` constructs its own inline DataSource, reading `DB_*` (yet another naming scheme).
**Business impact:** Documented migration commands in README/CI cannot run. Fresh deployments cannot create schema; CI `migration:run` stage fails; seed diverges from app config. Release cannot bootstrap database.
**Recommended solution:** Create `apps/api/src/database/data-source.ts` exporting a DataSource reading the unified config; point TypeORM CLI scripts (`-d src/database/data-source.ts` or built js path), Nest `TypeOrmModule.forRootAsync` and `seed.ts` to the same factory; add migration up/down smoke scripts.
**Acceptance criteria:** `npm run migration:run` succeeds on empty PostgreSQL; `migration:revert` reverses cleanly; `seed.ts` uses same config; CI proves fresh migration + seed idempotency.
**Required test evidence:** CI job: fresh postgres -> migration:run -> verify tables -> revert -> re-run; seed twice without duplicate errors; data-source unit test.

### DEF-007 | Critical | `docker/ai.Dockerfile:31,34,37,46`; `docker/web.Dockerfile:8,28`; `docker/api.Dockerfile:8,30,38`; `docker/nginx.conf:24,38-39`; `.gitignore` (`/.dockerignore`)
**Root cause (multiple independent build/runtime failures):**
- AI Dockerfile: `RUN adduser --disabled-password --geos "" appuser ...` — invalid option (`--gecos`); `COPY apps/ai/ ./app` copies contents of `apps/ai` into `/app/app`, producing `/app/app/main.py` instead of `/app/app/main.py` module layout expected by `app.main:app` (source is `apps/ai/app/main.py` -> `/app/app/app/main.py`); `PATH=/root/.local/bin` but runs as non-root `appuser` which cannot read `/root` (packages installed with `pip --user` under root).
- Web Dockerfile: `FROM node:18-alpine` while `vite@8` and `vitest@5` require modern Node (Vite 8 requires Node 20.19+ / 22.12+); `sed` sets nginx user to `appuser` which does not exist in the nginx image (worker start failure).
- API Dockerfile: `HEALTHCHECK ... http://localhost:3000/health/live` but `setGlobalPrefix('api/v1')` makes route `/api/v1/health/live`; runtime copies full `node_modules` (includes dev deps) despite "production deps only" comment; Node 18 base vs CI Node 20.
- Nginx: `location /api/ { proxy_pass http://api:3000/; }` trailing slash strips `/api/`, so `/api/v1/auth/login` is forwarded as `/v1/auth/login` -> 404; `location /health` proxies `/health` which is `/api/v1/health`.
- No root `.dockerignore` (only `docker/.dockerignore`, not used by build context `.`), so `COPY apps/api/ ./` / `COPY apps/web/ ./` can copy host `node_modules`, coverage, `.env` into images/slow context.
**Business impact:** Docker/K8s builds and deployments fail or serve broken routes; production images cannot start. Local `docker compose up` builds fail. No container can be trusted until rebuilt and tested.
**Recommended solution:** Fix AI Dockerfile (use `adduser --disabled-password --gecos ""`, create `/app/app` appropriately by copying `apps/ai/app` and `apps/ai/requirements.txt`; install deps system-wide or to `/home/appuser/.local` with PATH); fix web Dockerfile Node version and nginx user/ports; use `node:20-alpine`/`22` for API; use `npm ci --omit=dev` runtime stage (or prune); fix nginx to preserve `/api` prefix (`proxy_pass http://api:3000;` without trailing slash) and health path; add root `.dockerignore` (and remove `/.dockerignore` from `.gitignore`); align compose/K8s probes to `/api/v1/health/*`.
**Acceptance criteria:** `docker build` succeeds for all 3 images from clean checkout; containers start and pass healthchecks; browser/API routing via nginx works (`/api/v1/...` reaches NestJS); image sizes reasonable; no dev dependencies in API runtime; `docker compose up` reaches healthy.
**Required test evidence:** CI build each image (no dev volumes); container smoke tests hitting `/api/v1/health/ready`, `/api/v1/auth/login`, web `/`; nginx routing test; Trivy scan on built images.

### DEF-008 | Critical | `.github/workflows/ci.yml:50,223-237,252-271`; `.github/workflows/cd-staging.yml:35-92`; `.github/workflows/cd-production.yml:3-30,54-105`
**Root cause:**
- CD staging/production trigger on every `push` to `main` with **no `needs`/CI gate**; production "manual approval" job is only `run: echo` (real approval depends on an external environment rule not defined in repo).
- Both CD workflows run `docker/metadata-action` with `images: .../itsm-api` only, then reuse `steps.meta.outputs.tags` for API, AI, and Web push steps -> all three images are pushed to the same API repository/tags, overwriting each other.
- Staging: `kubectl apply -k k8s/overlays/staging` (manifests namespace `itsm`; overlay has no namespace change) then `kubectl rollout status ... -n itsm-staging` -> namespace mismatch/failure.
- Base kustomization uses literal tag `sha-{{GIT_SHA}}` (unexpanded placeholder); registry `ghcr.io/itsm-platform/...` differs from workflow `ghcr.io/${{ github.repository_owner }}/...`.
- `build-images` uses `push: false`, but `security-container` runs Trivy against `docker://ghcr.io/...`, an image that was never pushed -> scan job cannot find image; only API image scanned; Snyk and npm audit have `continue-on-error: true`; actions pinned to `@master`.
- `lint-frontend` runs `eslint ... --fix` in CI (mutates checkout; not a clean check); `test-frontend` runs `npm run test:unit` fine, but no E2E job and no `vite build`/`tsc` beyond lint-frontend (which fails at tsc).
- CD smoke tests run `npx playwright test` without `npm ci` / Playwright browser install; would fail before testing.
- `cd-production` rollback step only prints `kubectl rollout history`; no actual rollback/blue-green mechanism.
**Business impact:** CI results cannot be trusted; CD can deploy unverified/broken code to staging/production and overwrite images; pipeline fails at multiple steps; production release claims in README are false.
**Recommended solution:** Gate CD on CI (`workflow_run` or reusable workflow/needs), build and push each image with its own metadata/action tags, validate kustomize/namespace and substitute image digest at deploy time (not placeholder), fix staging overlay namespace/service accounts/config, push images to registry before Trivy scan or scan locally loaded images, remove `continue-on-error` from security gates, pin actions to commit SHAs, remove `--fix` in CI, add frontend build + typecheck + Playwright job in CI, install deps/browsers for smoke tests, implement real approval (environment protection documented/configured) and real rollback procedure.
**Acceptance criteria:** CI green from clean checkout on a feature branch; CD only runs after CI pass; three distinct images pushed with correct tags/digests; staging deploy + smoke test passes; production requires manual environment approval and rollback tested; scans block on high/critical.
**Required test evidence:** Green CI run artifacts; image registry listing showing 3 repos/digests; staging deploy log + smoke output; rollback drill log; Trivy/Snyk reports attached.

### DEF-009 | Critical | `apps/ai/app/main.py:126-131,177-199`; `apps/ai/app/api/v1/endpoints/chatbot.py:144-167`; `triage.py`; `apps/ai/app/services/model_registry.py`
**Root cause:** The FastAPI AI service has no authentication/authorization on any endpoint. `CORSMiddleware` allows `allow_origins=["*"]` with `allow_credentials=True`. Admin endpoints `POST /api/v1/ai/train` and `GET /api/v1/ai/evaluate` are public. TenantId is a client-supplied field (`TriageRequest.tenantId`, `ChatbotMessage.tenantId`); chatbot calls the NestJS KB API with `params={"tenantId": tenant_id}` without auth, and training/registry keys models by arbitrary supplied tenant strings. Startup auto-trains (`TRAIN_ON_STARTUP=true`) on every boot.
**Business impact:** Anyone who can reach the AI service can trigger expensive retraining/evaluation (DoS/cost), probe health/tenant model listing (`/health` returns tenant list), query KB content for arbitrary tenants (if KB API reachable without auth), and spoof tenantId to poison/consume models. Tenant isolation of AI is bypassed by design.
**Recommended solution:** Put AI behind an internal-only network/service auth (shared secret/HMAC/mTLS), remove public admin endpoints or protect with admin auth; restrict CORS to configured origins (no `*` with credentials); derive tenant from verified auth context/token passed by NestJS, never trust body tenantId for cross-tenant access; validate tenant against tenant registry; add rate limits and request size caps; disable auto-training in production (load persisted models; retrain via protected job).
**Acceptance criteria:** Unauthenticated calls to AI endpoints rejected (401/403) except health; admin endpoints protected; CORS allowlist enforced; tenant ID sourced from signed service token and cross-tenant retrieval denied; training/retraining audited and rate-limited.
**Required test evidence:** Security tests for unauth/admin/CORS; cross-tenant chatbot/triage tests; rate-limit test; startup time test with `AI_TRAIN_ON_STARTUP=false`.

### DEF-010 | High | `apps/api/package-lock.json`, `apps/web/package-lock.json`
**Root cause:** Fresh `npm audit` on 2026-12-30: API **106** advisories (0 critical, 15 high, 91 moderate; production-only 68: 14 high, 54 moderate). Web **6** high (all in `@typescript-eslint/*`/`minimatch` dev toolchain; production-only 0). Historical `REMEDIATION.md` numbers (84/16) are stale.
**Business impact:** Known high-severity vulnerabilities in runtime dependencies (`@nestjs/*`, lodash, body-parser, multer, nodemailer, minio, js-yaml, zod, query-string/decode-uri-component, picomatch); risk of DoS/prototype pollution/etc. Security report claiming 0 is false.
**Recommended solution:** Remediate package-by-package with tests (do not blind `--force`): upgrade NestJS ecosystem, multer/nodemailer/minio/js-yaml/zod/OTel where compatible; use overrides where safe and verify; upgrade `@typescript-eslint` toolchain for web (or accept documented dev-only risk); enable Dependabot/Renovate; make production audit gate fail CI.
**Acceptance criteria:** 0 critical/high in production deps (`npm audit --omit=dev --audit-level=high` exits 0); dev high either fixed or documented accepted risk with rationale; lockfiles reflect fixes; tests/build pass.
**Required test evidence:** Before/after `npm audit --json` artifacts; CI gate output; unit/integration/build run after upgrades.

### DEF-011 | High | `docs/08-audit/audit-report.md`; `docs/06-security/security-scan-report.md`; `scripts/load/load-test-report.md`; `CHANGELOG.md:8-52`; `docs/08-audit/evidence-index.md`
**Root cause:** Documents contain claims contradicted by executed evidence: audit-report claims 10.0/10 PASSED with "end-to-end verified" and zero defects; security-scan-report claims 0 vulns (including dev deps) and "Row Level Security (RLS) at DB level", ClamAV virus scan, TLS 1.2+; load-test-report claims PASS with sample k6 output while no test artifact exists; CHANGELOG claims "real data training pipeline", drift detection, bias audit files that do not exist; README claims 10/10, auto-deploy/rollback proven.
**Business impact:** Misrepresents production readiness to reviewers/employers/customers; undermines trust; contradicts honest scorecard (7.5 NOT READY) and this audit. Could constitute misleading release evidence.
**Recommended solution:** Retire or rewrite `audit-report.md` to reflect verified results; update `quality-scorecard.md` (or point to this audit's scorecard); correct security/load reports to "not verified" unless artifacts attached; reconcile CHANGELOG with real files; fix README claims and commit counts; never publish projection as result.
**Acceptance criteria:** Every claimed metric links to a reproducible artifact in repo/CI; no contradictory claims between docs; scorecard uses verified marks only.
**Required test evidence:** Cross-check doc claims against evidence index; CI artifact links; reviewer sign-off.

### DEF-012 | High | `apps/api/src/modules/auth/auth.service.ts:48,217-270,305,368,600-645`; `auth.controller.ts:172-173`
**Root cause:** Session verification in `refresh()` ignores `session.refreshTokenHash` (looks up by `userId`, never compares), has no token-type/jti check, and deletes all user sessions on rotation (single session lookup). Refresh token is taken from request body, not cookie. `mfaChallenges`, `passwordResetTokens`, `emailVerificationTokens` are process-local `Map`s. Password reset tokens are stored plaintext in memory and emailed plaintext.
**Business impact:** Any valid refresh JWT for a user is accepted while any session row exists (no binding to issued token); rotation is not per-token; multi-replica/restart loses MFA/reset/verification state; password reset not durable; session hijack/replay window wider than intended.
**Recommended solution:** Store hashed refresh token per session, compare submitted token hash and expiry; token family + reuse detection; read refresh cookie; revoke one session on logout, all on password change; move MFA challenges + reset/verification tokens to Redis with TTL and single-use atomic consume; include `jti`/token type claims.
**Acceptance criteria:** Refresh only succeeds for the matching active session token; old token reuse rejected and session revoked; tokens single-use; flows survive API restart and work across 2 replicas; logout invalidates only that device.
**Required test evidence:** Unit + integration tests for rotation, replay, expiry, revocation, cross-device logout; Redis-backed store tests; restart test.

### DEF-013 | High | `apps/api/src/modules/auth/auth.service.ts:72-110, 396-400, 472-480`
**Root cause:** `register()` hardcodes tenant `00000000-0000-0000-0000-000000000001` (ignores request/invite tenant); `validateUser()` and `createUser()` check email globally `where: { email }` while DB uniqueness is `(tenant_id, email)`; login is not tenant-aware.
**Business impact:** All self-registered users land in one default tenant even if multi-tenant registration is intended; same email cannot exist in two tenants via app; login could authenticate the wrong tenant's user if duplicates exist; first tenant dependency/failure if default tenant absent.
**Recommended solution:** Registration must resolve an existing tenant (slug/domain/invite token) or explicitly be single-tenant; enforce login tenant resolution (tenant slug + email, or globally unique email); scope all lookups by tenant where required; seed default tenant deterministically or provide onboarding API.
**Acceptance criteria:** Registration binds to resolved tenant; duplicate email across tenants handled per product decision; login unambiguous; tests for two tenants with same email and for missing tenant.
**Required test evidence:** Auth unit/integration tests with 2 tenants; cross-tenant email collision test; migration/seed test.

### DEF-014 | High | `apps/api/src/app.module.ts:60-63`; `apps/api/src/modules/auth/auth.service.ts`; `auth.controller.ts` (MFA disable/enable)
**Root cause:** `ThrottlerModule.forRoot` is imported but `ThrottlerGuard` is never registered as `APP_GUARD` or used via `@UseGuards` anywhere (grep: 0 matches). MFA is optional and not enforced for admin/manager roles; only self-service setup exists.
**Business impact:** Brute-force/credential stuffing and API abuse are not rate-limited despite docs claiming 100 req/60s; privileged accounts can operate without MFA, contrary to security claims.
**Recommended solution:** Register `ThrottlerGuard` globally (or per controller), add stricter limits for auth endpoints and AI, configure behind proxy correctly; enforce MFA enrollment for admin/manager with policy and recovery; add tests.
**Acceptance criteria:** 429 returned after threshold (auth stricter); headers present; admin without MFA blocked or forced to enroll; tests verify.
**Required test evidence:** Integration tests for 429 on login/API, MFA enforcement test, load test.

---

## P1 — High priority / production readiness

### DEF-015 | High | `apps/api/src/modules/attachments/attachments.service.ts:52-110, 123-128`; `incidents.service.ts:413-465`; `docker-compose.yml`
**Root cause:** `scanForViruses()` is a stub always returning `'clean'` with a log ("Simulated virus scan"); MIME blocking is a tiny denylist; storage path `attachments/{ticketId}/{multer filename}` predictable/original extension preserved; no download authorization check visible; MinIO defaults `minioadmin/minioadmin`.
**Business impact:** Malicious uploads accepted and marked clean; stored XSS via HTML/SVG or executables with generic MIME; IDOR file access risk; default object-storage admin creds expose all attachments.
**Recommended solution:** Real antivirus (ClamAV) async scan with quarantine status; allowlist safe MIME/extensions + magic-byte validation; random storage keys; size/count limits; authorized presigned URLs scoped to tenant/ticket; generated secrets for MinIO; tests with EICAR/oversize/bad MIME.
**Acceptance criteria:** Unsupported types rejected; infected sample quarantined/blocked; download requires auth + tenant match; no default MinIO creds.
**Required test evidence:** Upload security tests (EICAR, executable disguised, SVG), authorization tests, MinIO config check.

### DEF-016 | High | `apps/ai/app/**`; `apps/ai/app/services/training_service.py:1-6,104-116`; `llm_service.py:34,44,91`; `chatbot.py:92,144-167`; `evaluation_service.py`
**Root cause:** LLM disabled by default (`AI_ENABLE_LLM=false`) and no API key configured anywhere; chatbot/KB generation silently fall back to keyword/template or return None. Training only synthetic data for two hardcoded tenants; `ModelRegistry.get_or_train()` does not actually train on demand (returns untrained model -> `fallback=true`) for any real tenant. No RAG/vector store/semantic KB retrieval (chatbot uses plain HTTP query to NestJS KB list). No persisted evaluation results (`apps/ai/data/eval` empty) or published metrics; Brier score calculation in `triage_model.py` uses multi-class labels incorrectly for binary/each task (potential wrong Brier). No prompt-injection defense, output schema validation, cost/latency dashboard, or human-approval gate persisted. CHANGELOG references nonexistent `real_data_training.py`, `drift_detection.py`, `bias_audit.py`.
**Business impact:** Marketing claims of AI/RAG/real-data training are unsupported; real tenants get no predictions; chatbot answers are not genuinely grounded/generated; no measured quality/calibration evidence for production decisions.
**Recommended solution:** Define and document provider abstraction (OpenAI-compatible + local model option); real training pipeline from tenant-scoped PostgreSQL tickets with fallback; vector store/embeddings for semantic KB search/RAG; structured outputs validated with Pydantic/JSON schema; prompt-injection defenses and tenant-isolated retrieval; evaluation dataset + committed results (accuracy/precision/recall/F1/Brier/latency/cost) with thresholds; feature flags truthful in docs/README.
**Acceptance criteria:** For a seeded tenant, triage returns trained non-fallback predictions; evaluation report with real metrics committed; chatbot uses KB retrieval + LLM or is explicitly documented as rule-based; tests cover prompt injection, tenant isolation, structured output failure paths.
**Required test evidence:** AI pytest passing in Docker/CI; evaluation artifacts; end-to-end triage/chatbot tests; benchmark/latency/cost report.

### DEF-017 | High | `apps/web/src/pages/changes/Page.tsx:184`; `apps/web/src/pages/kb/Page.tsx:57,67`; `apps/web/src/pages/notifications/Page.tsx:122,162`
**Root cause:** Verified `tsc --noEmit` fails with 5 errors: `ShieldAlert` not imported in changes page; `Card` not imported in notifications page; `setError` undefined in kb page. `npm run build` = `tsc && vite build` therefore fails; Docker web build fails; CI lint-frontend `tsc --noEmit` fails.
**Business impact:** Frontend cannot build/deploy; CI cannot pass; three pages broken at compile level.
**Recommended solution:** Add missing imports/hooks (`ShieldAlert` from lucide-react, `Card` UI import, `useState` for error state) and run full `tsc && vite build` locally/CI.
**Acceptance criteria:** `npx tsc --noEmit` clean; `npm run build` produces dist; CI lint/build job green.
**Required test evidence:** CI build log; local tsc output clean; smoke test serving built assets.

### DEF-018 | High | root `package.json:7-15`; `apps/web/package.json`; `apps/ai/` (no package.json); `README.md:56-103`
**Root cause:** Root `package.json` has no `"workspaces"` field, yet scripts call `npm run ... --workspace=apps/api|apps/web|apps/ai`; `apps/ai` has no `package.json`; `apps/web` has no `test` script (only `test:unit`), while README instructs `cd apps/web && npm test`; root `test` references `apps/ai` workspace which cannot resolve; README migration command fails (DEF-006); README `cp .env.example .env.development` then API ignores file (DEF-005); README claims 10/10 and release automation unproven.
**Business impact:** Documented quick-start and root commands do not work; onboarding and CI/reviewer reproduction fail; credibility damage.
**Recommended solution:** Either add npm workspaces config (and handle Python separately) or rewrite root scripts without workspace flags; add web `test` alias or fix docs; align README commands, ports, env names, migration/seed steps with reality; replace unverified claims with verified status.
**Acceptance criteria:** Every command in README executes successfully from clean clone (documented pre-reqs); root scripts work; doc claims match audit evidence.
**Required test evidence:** Scripted clean-checkout smoke run of README steps; CI matrix job.

### DEF-019 | High | `docker-compose.yml` (whole file; lines 15,22,54-55,73-77,110,123,139,155,162,183,191,211,227,232-233,247)
**Root cause:** Explicitly dev-only stack presented as primary deployment: unpinned `minio/minio:latest`, `prom/prometheus:latest`, `prom/alertmanager:latest`, `grafana/grafana:latest`, `grafana/loki:latest`; default credentials (`itsm_pass`, `guest/guest`, `minioadmin/minioadmin`, Grafana `admin/admin`); API `npm run start:dev` with host volume; AI `--reload`; Web `npm run dev`; no `restart:` policies; DB healthcheck hardcodes `-U itsm_user -d itsm_db`; no API healthcheck; `AI_ENABLE_LLM: "true"` without provider key; API env incomplete (DEF-005); ports expose DB/Redis/RabbitMQ/MinIO/Grafana to host by default.
**Business impact:** Insecure defaults, non-reproducible builds, no self-healing, misleads as production; credentials leak if port-forwarded; `api` won't start due env validation.
**Recommended solution:** Keep dev compose but clearly label; add `docker-compose.prod.yml` (or compose profiles) using pinned digests, required-secret interpolation (no insecure defaults), production commands/static build, healthchecks, restart policies, non-root users, no host DB ports in prod, AI LLM config validated; use env vars in healthcheck (`$$POSTGRES_USER`).
**Acceptance criteria:** `docker compose -f docker-compose.prod.yml config` shows no defaults/latest; prod compose starts healthy; dev compose API starts healthy; docs separate dev vs prod.
**Required test evidence:** Docker compose config validation; startup/smoke in both modes; secret scan.

### DEF-020 | High | `k8s/base/api-deployment.yaml:28-69`, `ai-deployment.yaml`, `web-deployment.yaml`, `kustomization.yaml:11-51`; `k8s/overlays/staging/kustomization.yaml`; `k8s/overlays/production/*`
**Root cause:** Base images/tags use literal `sha-{{GIT_SHA}}` (never templated by kustomize; overlays only change to `staging-latest`/`production-latest`, not real digests); registry mismatch with CD workflows (`ghcr.io/itsm-platform` vs `ghcr.io/<owner>`); staging overlay does not change namespace/service accounts while CD targets `itsm-staging`; production/staging share namespace `itsm`; `secretGenerator` literals contain `${DATABASE_URL}` etc. which kustomize does not interpolate (secrets become literal placeholders); API probes hit `/health/live`/`/health/ready` but routes are under `/api/v1`; web deployment passes `VITE_API_URL` as runtime env (Vite bakes at build time; useless at runtime); no NetworkPolicies/Ingress TLS cert provisioning; `bases:` deprecated; `commonLabels` deprecated; `envFrom` references generated secret/config names without hash (disabled fine).
**Business impact:** Manifests cannot deploy a working system; pods crash/probe fail; secrets invalid; CD rollout checks fail; production claims unverifiable.
**Recommended solution:** Use images with real digest substitution (`kustomize edit set image` or Helm/Argo); align registry; create staging namespace/overlay; deliver secrets via External Secrets/SealedSecrets (not literal generator); fix probe paths to `/api/v1/health/*`; configure build arg for web API URL; add NetworkPolicies, PDB/HPA (prod already has some), resource limits, TLS cert manager; validate with `kubectl kustomize`/`kubeconform`.
**Acceptance criteria:** `kubectl kustomize` outputs valid manifests with real digests for each env; staging deploy healthy; probes pass; secrets not plaintext/placeholder; policy checks pass.
**Required test evidence:** kustomize/kubeconform output; staging rollout logs; Kubernetes smoke test; secret inspect.

### DEF-021 | Medium | `.github/workflows/ci.yml`; `.github/workflows/cd-*.yml`; `docker-compose.yml`; `infra/*`
**Root cause:** Loki container has no promtail/fluent-bit log shipper or Docker logging driver config — logs never reach Loki. Jaeger OTLP endpoint okay but no verification. Alertmanager config routes to email/Slack placeholders without secrets verified. Heartbeat script exists but no scheduler/cron/k8s CronJob. CI does not run E2E, load, k6, migration reversal, backup/restore, k8s validation, or dependency container scans for AI/Web; no coverage threshold enforcement because we couldn't run coverage (Vitest config has thresholds; API jest has thresholds). Synthetic/alert delivery never tested.
**Business impact:** Observability claims unverified; incidents would not alert; release gates absent for several quality categories.
**Recommended solution:** Add promtail/Alloy service or Docker Loki logging plugin, dashboards/datasources provisioning checked; scheduled heartbeat CronJob with alert; secret-managed Alertmanager receivers + test alert; CI jobs for E2E (compose stack), migration up/down, kustomize validation, image scans (all 3), coverage artifacts, contract tests; backup/restore job and documented recovery drill.
**Acceptance criteria:** Logs visible in Loki with correlation IDs; test alert delivered to channel; heartbeat runs on schedule and alerts on failure; CI enforces each gate with artifacts.
**Required test evidence:** Grafana screenshot/query result, Alertmanager fired alert log, heartbeat run history, CI artifact links, restore drill log.

### DEF-022 | Medium | `apps/api/src/*` (event service, sla worker); `scripts/`; docs
**Root cause:** `EventService.publishTicketCreated` is fire-and-forget without outbox table/idempotency (grep shows no outbox/migration). SLA worker/background jobs have no tenant context/RLS handling. No backup scripts/restore test even though deployment guide documents backup; no DR runbook executed; no `pg_dump` automation in repo; `scripts/smoke/smoke-test.sh` not wired in CI; `scripts/synthetic/heartbeat.js` not scheduled.
**Business impact:** Lost events on crash (notifications/AI/SLA drift), duplicate processing risk, no recoverability evidence, SLA jobs may violate RLS once added or run unscoped now.
**Recommended solution:** Add transactional outbox table + publisher + idempotent consumers with dedupe keys and DLQ/retry; worker sets tenant context per tenant; add backup cron/script + documented restore drill with evidence; schedule synthetic monitor.
**Acceptance criteria:** Event published atomically in same transaction as state change; retries/DLQ tested; restore from backup verified with checksum/data check; jobs tenant-scoped.
**Required test evidence:** Outbox integration test (crash/retry), consumer idempotency test, backup restore test report, scheduled monitor evidence.

### DEF-023 | Medium | `apps/api/src/common/interceptors/audit.interceptor.ts:29-78`
**Root cause:** Audit interceptor logs full `request.body` and `responseData` into `audit_logs.metadata` for every POST/PUT/PATCH/DELETE. Login/register/password-reset/MFA bodies contain passwords/tokens/TOTP codes; response data may contain tokens/PII. Also interception is post-response `tap(async ...)` unawaited (can lose audit records on shutdown); DB query runs outside tenant context (once RLS added, insert may fail unless context set); audit failures only logged.
**Business impact:** Sensitive credentials/PII stored in audit logs (compliance/security breach); audit records inconsistent.
**Recommended solution:** Redact denylisted fields (password, passwordHash, accessToken, refreshToken, totpCode, secret, token, etc.), avoid logging full body/response; write audit records transactionally/outbox; include correlation ID; set tenant context for insert; unit tests for redaction.
**Acceptance criteria:** Audit logs contain no raw passwords/tokens; security test asserts redaction; audit write failure strategy documented/alerted; audit rows have tenant/user/correlation.
**Required test evidence:** Unit tests for redaction; integration test login -> audit row without password; DB inspection.

### DEF-024 | Medium | `docker/nginx.conf:9-14`, `apps/api/src/main.ts:93-113`; `apps/api/src/main.ts:69-74`
**Root cause:** Nginx server listens only on port 80 and has no TLS certificate config; HSTS header over HTTP has no effect. CSP includes `'unsafe-inline'` for script/style (weak). Swagger UI is always enabled in production (`/api`). CORS origins env default `http://localhost:5173`; AI CORS `*`. No CSRF protection for cookie auth (SameSite Strict helps but not defense-in-depth for same-site subdomains/misconfig).
**Business impact:** Transport not encrypted at edge (if terminating elsewhere, HSTS only valid on TLS); weakened CSP; API docs exposed in prod; CSRF risk.
**Recommended solution:** Terminate TLS at ingress/load balancer with cert automation and configure nginx TLS config if standalone; remove unsafe-inline via nonce/hash/CSS extraction where feasible; gate Swagger behind non-prod/admin; add CSRF token for cookie mutations; tighten CORS per env.
**Acceptance criteria:** HTTPS redirect/TLS scan A/A+; CSP passes security check; Swagger disabled in production; CSRF tests pass.
**Required test evidence:** TLS config test / SSL Labs or testssl.sh output; header test; CSRF negative test; prod config snapshot.

### DEF-025 | Medium | `.env.example`, `docker-compose.yml`, `.github/workflows/ci.yml`
**Root cause:** `.env.example` contains weak default credentials (itsm_pass, minioadmin, dev JWT secrets placeholder); Compose retains insecure fallbacks for Postgres/MinIO/RabbitMQ and Grafana admin/admin even though secrets partially externalized; CI uses fallback `${{ secrets.POSTGRES_PASSWORD || 'itsm_pass' }}`; no secret scanning in CI; `.gitignore` excludes root `.dockerignore`; local `.env.development` contains dev secrets (untracked, okay but workflow copies it).
**Business impact:** Defaults propagate to deployments; weak credentials risk; history/secret scan not enforced.
**Recommended solution:** Replace defaults with mandatory env vars in non-dev; generate secrets via scripts/secret manager; add gitleaks/trufflehog CI; document rotation; strip fallbacks from CI or use ephemeral generated values; fix `.gitignore` `.dockerignore` entry.
**Acceptance criteria:** Startup fails if required secrets absent; secret scan clean; no default passwords in prod configs.
**Required test evidence:** Secret scan report; config validation test; CI fail on injected dummy secret.

### DEF-026 | Medium | `docs/05-devops/deployment-guide.md`, `docs/04-testing/*`, `docs/02-architecture/*`
**Root cause:** Documentation describes production features not present: `real_data_training.py`, `drift_detection.py`, `bias_audit.py` (CHANGELOG) do not exist; backup/restore, blue/green, rollback <5 min not implemented in workflows; test reports and load test results fabricated/unsupported; "all P0 acceptance criteria E2E" unverified; README still advertises 10/10 and automatic release.
**Business impact:** Reviewers/auditors misled; gaps hidden; onboarding built on wrong assumptions.
**Recommended solution:** Reconcile docs with implementation; mark unverified/planned; add ADRs for changes; keep docs-as-code in PR checklist; regenerate reports from real artifacts.
**Acceptance criteria:** No doc claim without linked executable evidence; docs reviewed against verified audit.
**Required test evidence:** Doc link check in CI; evidence index validated.

---

## P2 — Lower priority / quality

### DEF-027 | Medium | Windows lint results: `apps/api` 1018 errors / `apps/web` 6434 errors
**Root cause:** All reported ESLint errors are Prettier `Delete ␍` CRLF issues on Windows checkout (0 logic errors reported besides 49/74 warnings). `.prettierrc`/eslint endOfLine setting or `.gitattributes` missing; CI runs on Linux LF so likely passes prettier there, but local clean lint fails.
**Impact:** Developer friction; CI lint uses `--fix` on web masking drift; CRLF commits churn diffs.
**Recommended solution:** Add `.gitattributes` (`* text=auto eol=lf`), set Prettier `endOfLine: "lf"` consistent, remove `--fix` from CI lint, rerun lint and fix real warnings (any types).
**Acceptance criteria:** `npm run lint` passes locally (Windows/Linux) without `--fix`; warnings policy agreed.
**Required test evidence:** CI lint job without `--fix`; local lint output.

### DEF-028 | Low | Git history; `w0-engineering-foundation` branch; dirty `apps/api/package-lock.json`
**Root cause:** 31 commits all on 2026-12-30 within ~70 minutes; branch `w0-engineering-foundation` points at same commit as main; README mentions 20 commits, REMEDIATION says 3; uncommitted lockfile diff present before audit.
**Impact:** Portfolio credibility; can't tell which changes are approved; accidental unrelated commit risk.
**Recommended solution:** Reconcile branch strategy (keep W0 work on branch until reviewed), commit/revert intentional lockfile changes with explanation, correct docs history claims (do not fake history).
**Acceptance criteria:** Clean working tree for approved state; documented branch per work package; README/REMEDIATION consistent with actual git log.
**Required test evidence:** `git status` clean; branch diff review; `git log --stat`.

### DEF-029 | Low | `apps/ai/app/api/v1/endpoints/kb_generation.py:46`
**Root cause:** Pydantic deprecation warning: `max_items` deprecated, use `max_length` (Pydantic v2.14+/3 future).
**Impact:** Future breakage/noise.
**Recommended solution:** Replace with `max_length=50` and pin/test Pydantic version.
**Acceptance criteria:** No deprecation warnings in pytest.
**Required test evidence:** CI pytest warning log.

---

## Defect count summary

| Severity | Count | IDs |
|---|---:|---|
| Critical | 9 | DEF-001..009 |
| High | 11 | DEF-010..020 |
| Medium | 7 | DEF-021..027 |
| Low | 2 | DEF-028, DEF-029 |
| **Total** | **29** | |

Note: DEF-020 (K8s manifests) is rated High and sits in the P1 section below;
P2 section contains Medium/Low items (DEF-021..029).
