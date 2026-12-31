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
- Optional TOTP MFA fields exist on the user model; the challenge flow is a documented extension point.

## Authorization (RBAC)

- Six roles: `END_USER`, `AGENT`, `TEAM_LEAD`, `MANAGER`, `ADMIN`, `SUPER_ADMIN`.
- ~40 fine-grained permissions in `packages/shared/permissions.ts`, shared by API guards and the React UI.
- Global `JwtAuthGuard` (honors `@Public()`) then `PermissionsGuard` (enforces `@RequirePermissions` / `@Roles`).
- **Row-level scoping**: end users only see incidents they requested, are assigned to, or watch; the generic
  resource engine applies `ownerField` scoping and always applies tenant filtering.
- Administrative resources (audit, settings, webhooks, AI governance, user management) require elevated permissions;
  the E2E suite verifies an end user receives **403** for audit logs.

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
- Recommended: add Helmet (`helmet()`) for security headers and `@nestjs/throttler` for rate limiting,
  especially on `/auth/*` (tracked in `KNOWN_LIMITATIONS.md` as a hardening task).
- Centralized exception filter avoids leaking stack traces in production responses (full stacks are logged server-side).
- Request correlation IDs (`x-request-id`) on every response and audit record.

## Secrets

- Secrets come from environment variables; `apps/api/.env` is git-ignored and only `.env.example` (placeholders) is committed.
- Production: inject via Docker/Kubernetes secrets or a secret manager (Vault / Azure Key Vault / AWS Secrets Manager).
- The Docker Compose file uses local development defaults — override `JWT_*` before any public deployment.

## Audit & compliance

- `AuditLog` records create/update/delete, login, transition, approval and AI-generation actions with actor,
  resource, IP, user agent and request id.
- Incident `IncidentHistory` provides ticket-level field audit; `OutboxEvent`/`WebhookDelivery` provide integration traceability.
- Data deletion is soft-delete for core aggregates; define a retention/archival policy for audit, outbox and breach tables.

## Responsible disclosure

Report vulnerabilities privately to the maintainers. Provide reproduction steps, impact and a suggested fix.
Do not open public issues for security problems.
