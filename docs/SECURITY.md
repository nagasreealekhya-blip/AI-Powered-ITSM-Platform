# Security — ResolveIQ

ResolveIQ implements defense-in-depth appropriate for an internal/enterprise ITSM system.

## Authentication

- Passwords hashed with **bcrypt** (configurable rounds, default 10).
- JWT access tokens (15 m) signed with `JWT_ACCESS_SECRET`; refresh tokens (7 d) signed with a separate
  `JWT_REFRESH_SECRET`.
- Refresh tokens are stored as **SHA-256 hashes** and rotated on every use; old tokens are revoked.
  Password change revokes all refresh sessions.
- Public registration always assigns the `END_USER` role — clients cannot self-assign privileged roles.
- Login history records success/failure, IP and user agent. Account status (`ACTIVE/INACTIVE/SUSPENDED`)
  is enforced at login.
- **TOTP MFA (RFC 6238)** is implemented end-to-end without external dependencies: authenticated
  `mfa/setup|enable|disable` endpoints, a login challenge (`{ mfaRequired: true }` until a valid 6-digit
  code is supplied), a Profile enrollment/management UI, +/-1 time-step drift tolerance and a smoke lifecycle test.
  **Secrets are encrypted at rest** with AES-256-GCM (`MFA_ENCRYPTION_KEY`; derived from the JWT secret for
  zero-config dev, tampered ciphertext fails closed) and **10 single-use recovery codes** are issued at
  enrollment (only SHA-256 hashes are stored; a used code is consumed and cannot be replayed).

## Authorization (RBAC)

- Six roles: `END_USER`, `AGENT`, `TEAM_LEAD`, `MANAGER`, `ADMIN`, `SUPER_ADMIN`.
- ~40 fine-grained permissions in `packages/shared/permissions.ts`, shared by API guards **and** the React UI:
  the sidebar, route guards (`RequirePerm`), Admin tabs and generic CRUD buttons all filter on the same map.
- Global `JwtAuthGuard` (honors `@Public()`) then `PermissionsGuard` (enforces `@RequirePermissions` / `@Roles`).
- **Row-level scoping**: end users only see incidents they requested, are assigned to, or watch; the generic
  resource engine applies `ownerField` scoping and tenant filtering. The same incident scope is enforced inside
  the **AI endpoints** (triage-adjacent lookups, draft, RCA, duplicates, copilot, insights) and the
  **analytics dashboard**, so AI/analytics cannot be used as a side channel around `/incidents` authorization.
- Generic resources apply least-privilege read permissions, `visibilityField` filtering (internal request
  comments), `publicWhere` filtering (drafts hidden from end users), and role-aware `selfWritable` field
  whitelists (requesters cannot self-approve requests or change status/assignee).
- Administrative resources (audit, settings, webhooks, approvals, AI governance, user management) require elevated permissions;
  the smoke suite verifies an end user receives **403** for audit logs, approvals and approval actions.

## Multi-tenancy

- Every business row has `tenantId`; all queries through the resource engine and incident service scope by it.
- Recommended production hardening: enable PostgreSQL **Row Level Security** with a per-request
  `app.current_tenant_id` setting and a least-privilege application role. Add a CI test that opens two tenants
  and asserts cross-tenant reads return zero rows.

## Input & data safety

- Global `ValidationPipe` with `whitelist: true` and DTOs (`class-validator`).
- Prisma parameterized queries — no string-built SQL in application code.
- File uploads restricted by field name, size (`MAX_ATTACHMENT_SIZE_MB`, default 25 MB) and stored outside
  the web root; downloads go through an access-controlled endpoint. Add MIME sniffing/ClamAV for production.
- JSON columns are parsed defensively; malformed JSON never crashes list endpoints.

## HTTP security

- CORS allow-list from `CORS_ORIGINS` (never `*` with credentials in production).
- **Helmet** security headers are applied globally and **`@nestjs/throttler`** enforces a global per-IP limit
  (default 300 req/min), with a stricter **12 req/min** policy on login/register/refresh.
- **Production secret guard**: the API refuses to boot with the built-in development JWT secrets when
  `NODE_ENV=production` unless `ALLOW_INSECURE_DEFAULTS=true` (set only for the bundled Compose demo).
- **CSV injection hardening**: exported cells beginning with `= + - @` (or tab/CR) are neutralized.
- **Webhook signing**: outbound webhooks carry `X-ResolveIQ-Signature: sha256=<HMAC-SHA256(secret, body)>`;
  failed deliveries are recorded and retried with exponential backoff.
- Centralized exception filter avoids leaking stack traces in production responses (full stacks are logged server-side).
- Request correlation IDs (`x-request-id`) on every response and audit record.

## Secrets

- Secrets come from environment variables; `apps/api/.env` is git-ignored and only `.env.example` (placeholders) is committed.
- Production: inject via Docker/Kubernetes secrets or a secret manager (Vault / Azure Key Vault / AWS Secrets Manager).
- The Docker Compose file uses local development defaults — override `JWT_*` before any public deployment.

## Audit & compliance

- `AuditLog` records resource create/update/delete, incident transitions, request submissions, approval
  decisions, fulfilment, workflow-rule executions and attachment uploads with actor, resource, IP, user agent
  and request id. Logins are recorded separately in `LoginHistory` (success/failure, IP, user agent), and every
  AI call is recorded in `AiInteraction` (feature, provider, latency, success/error).
- Incident `IncidentHistory` provides ticket-level field audit (including automated `WORKFLOW` changes);
  `OutboxEvent`/`WebhookDelivery` provide integration traceability.
- Data deletion is soft-delete for core aggregates; define a retention/archival policy for audit, outbox and breach tables.

## Responsible disclosure

Report vulnerabilities privately to the maintainers. Provide reproduction steps, impact and a suggested fix.
Do not open public issues for security problems.
