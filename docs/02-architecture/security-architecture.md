# Security Architecture — Enterprise AI-Powered ITSM Platform

## 1. Security Philosophy

**Secure by design, not by afterthought.** The platform follows OWASP Application Security Verification Standard (ASVS) Level 2+, with defense-in-depth across network, transport, application, data, and infrastructure layers.

**Zero trust principles:** Never trust, always verify. Every request is authenticated, authorized, and audited.

## 2. Threat Model (STRIDE)

| Threat | Asset | Mitigation |
|--------|-------|------------|
| Spoofing | User identity | MFA (TOTP), strong passwords, session binding, SSO |
| Tampering | Ticket data | RBAC, field-level permissions, immutable audit log, signed JWT |
| Repudiation | Actions | Immutable audit_logs + ticket_audit, tamper-evident timestamps |
| Information disclosure | PII, ticket content | TLS 1.2+, AES-256 at rest, field encryption, RLS, log masking |
| Denial of service | API availability | Rate limiting (per IP + user), circuit breakers, auto-scale, WAF |
| Elevation of privilege | Admin functions | RBAC, least privilege, MFA for admins, session revocation on pw change |

## 3. Security Controls by Layer

### 3.1 Network Layer
- TLS 1.2+ everywhere (HSTS, SSL Labs A+ target)
- CORS restricted to trusted origins
- API behind reverse proxy (Nginx) with rate limiting
- Internal service communication over private network/VPC
- Database not exposed to public internet

### 3.2 Transport Layer
- JWT access tokens: RS256 signed, 15-minute TTL
- Refresh tokens: hashed in DB, 7-day TTL, rotation on use, single-use
- Refresh tokens stored in HttpOnly, Secure, SameSite=Strict cookies
- CSRF protection: SameSite cookies + double-submit token for state-changing ops
- MFA: TOTP (RFC 6238) for admin/manager; SMS optional
- Session binding: IP + UA recorded; anomaly triggers re-auth

### 3.3 Application Layer
- NestJS Guards: role-based + permission-based access on every controller
- class-validator + class-sanitizer on all DTOs
- Parameterized queries via TypeORM/Prisma (no raw SQL concatenation)
- Output encoding for all rendered content
- Content Security Policy (CSP) headers
- X-Content-Type-Options: nosniff, X-Frame-Options: DENY
- Rate limiting: 100 req/min per IP, stricter on auth endpoints (5/min)
- Input length limits on all fields

### 3.4 Data Layer
- AES-256 encryption at rest (PostgreSQL pgcrypto or cloud provider EBS encryption)
- PII (email, phone) masked in logs; never logged in plaintext
- Sensitive fields (mfa_secret, password_hash) encrypted at rest
- Row Level Security (RLS) for multi-tenant isolation
- Backup encryption; backup access restricted
- `audit_logs` append-only; no UPDATE/DELETE via application

### 3.5 Infrastructure Layer
- Containers run as non-root user
- Minimal base images (distroless/alpine)
- Multi-stage Docker builds (no build tools in final image)
- Secrets via environment variables / secret manager (never in git)
- Dependency scanning (Snyk, npm audit) in CI
- Container image scanning (Trivy) in CI
- Host hardening per CIS benchmarks

## 4. Authentication Flow (Secure)

```
1. Client → POST /auth/login (credentials)
2. Server → verify password (bcrypt/argon2), check lockout, verify MFA if required
3. Server → issue access JWT (15m, RS256) + refresh token (7d, hashed, HttpOnly cookie)
4. Client → store access token in memory, refresh token in cookie
5. Client → API calls with Bearer access token
6. On 401 (expired access) → use refresh token cookie → new access token
7. On logout/password-change → revoke all refresh tokens for user
```

## 5. Authorization Matrix

| Resource | Admin | Manager | Technician | Requester | Viewer |
|----------|-------|---------|------------|-----------|--------|
| tickets:create | ✓ | ✓ | ✓ | ✓ (own) | ✗ |
| tickets:read (all) | ✓ | ✓ | ✓ (group) | ✗ | ✓ (group) |
| tickets:read (own) | ✓ | ✓ | ✓ | ✓ | ✓ (own) |
| tickets:update | ✓ | ✓ | ✓ (assigned) | ✗ | ✗ |
| tickets:assign | ✓ | ✓ | ✗ | ✗ | ✗ |
| tickets:delete | ✓ | ✗ | ✗ | ✗ | ✗ |
| users:manage | ✓ | ✓ | ✗ | ✗ | ✗ |
| sla:configure | ✓ | ✓ | ✗ | ✗ | ✗ |
| kb:publish | ✓ | ✓ | ✓ | ✗ | ✗ |
| analytics:read | ✓ | ✓ | ✗ | ✗ | ✓ |
| audit:read | ✓ | ✗ | ✗ | ✗ | ✗ |

## 6. Audit Logging Requirements

All of the following are logged immutably with `user_id`, `ip_address`, `user_agent`, `timestamp`, `action`, `entity_type`, `entity_id`, `metadata`:
- Login success/failure, logout, MFA challenge/verify
- Password change, MFA enable/disable
- Token refresh, session revocation
- Ticket create/update/delete, status change, assign, priority change
- Comment add (public + internal), attachment upload
- User/role/permission changes
- SLA policy changes, breach, escalation
- AI model prediction (input hash + output, not full PII)
- Data export/deletion (GDPR)

Audit records are **append-only**; soft-delete not permitted on audit tables.

## 7. OWASP Top 10 (2021) Coverage

| OWASP Risk | Status | Control |
|------------|--------|---------|
| A01: Broken Access Control | Covered | RBAC guards, permission checks, RLS |
| A02: Cryptographic Failures | Covered | TLS 1.2+, AES-256 at rest, RS256 JWT, bcrypt |
| A03: Injection | Covered | Parameterized queries, input validation, sanitization |
| A04: Insecure Design | Covered | Threat modeling, secure SDLC, ADRs |
| A05: Security Misconfiguration | Covered | Security headers, CORS, non-root containers, secret mgmt |
| A06: Vulnerable Components | Covered | Snyk/npm audit, Trivy, Dependabot |
| A07: Auth Failures | Covered | MFA, lockout, session mgmt, RS256, refresh rotation |
| A08: Software/Data Failures | Covered | Integrity checks, signed JWT, trusted dependencies |
| A09: Logging Failures | Covered | Structured logs, correlation IDs, append-only audit |
| A10: SSRF | Covered | URL allowlist for webhooks/outbound, no user-controlled fetch |

## 8. Secrets Management

| Secret | Storage | Rotation |
|--------|---------|----------|
| Database credentials | Env var / secret manager | 90 days |
| JWT signing private key | Secret manager (RSA key pair) | 1 year |
| AI provider API keys | Secret manager | 90 days |
| SMTP credentials | Secret manager | 90 days |
| Encryption keys | Secret manager / KMS | 1 year |

**Rule:** No secrets committed to git. `.env.example` committed with placeholder values only.

## 9. Security Testing

| Test | Tool | Frequency |
|------|------|-----------|
| Dependency scan | Snyk, npm audit | Every CI build |
| Container scan | Trivy | Every image build |
| SAST | SonarQube / eslint security plugin | Every PR |
| DAST | OWASP ZAP | Staging, pre-release |
| Penetration test | External firm | Annually + pre-launch |
| Security headers | observatory.mozilla.org | Per deploy |

## 10. Incident Response (Security)

- P1 security incident: response within 1 hour, containment within 4 hours
- Security log retention: 1 year hot, 7 years archive
- Breach notification: per GDPR (72 hours) and tenant contracts
- Postmortem required for all P1/P2 security events

---

**Security Lead:** ___________________  **Date:** __________
