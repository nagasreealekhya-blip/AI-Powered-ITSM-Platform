# ADR-005: Authentication — JWT + Refresh Tokens + MFA

**Status:** Accepted  
**Deciders:** Security Lead, Engineering Lead  
**Date:** 2026-12-27

## 1. Context

The platform needs secure authentication with session management, MFA for privileged roles, and token revocation on password change.

## 2. Decision

Use **JWT (RS256)** access tokens (15-min TTL) + **hashed refresh tokens** (7-day TTL, HttpOnly Secure SameSite cookies) + **TOTP MFA** for admin/manager roles.

## 3. Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| **JWT + Refresh (selected)** | Stateless access tokens, rotatable refresh, MFA support | Refresh token storage complexity |
| Session-based (server-side) | Simple revocation, server-controlled | Stateful, harder to scale, no mobile support |
| OAuth2 only | Standard, SSO-ready | Requires IdP, complex setup |

## 4. Consequences

**Positive:**
- Stateless access tokens scale horizontally
- Refresh token rotation limits theft window
- HttpOnly Secure cookies prevent XSS token theft
- MFA for privileged roles meets compliance
- Token revocation on password change

**Negative / Risks:**
- JWT cannot be revoked before expiry (mitigated by short 15-min TTL)
- Refresh token storage in database

## 5. Review Date

2027-06-27
