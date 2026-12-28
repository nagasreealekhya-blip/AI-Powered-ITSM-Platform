# Security Policy — Enterprise AI-Powered ITSM Platform

## 1. Policy Statement

Security is a first-class requirement. This platform is built to OWASP ASVS Level 2+ and follows secure SDLC practices. All personnel must adhere to this policy.

## 2. Scope

Applies to all code, infrastructure, data, personnel, and third-party services associated with the AI-Powered ITSM Platform.

## 3. Roles & Responsibilities

| Role | Security Responsibilities |
|------|---------------------------|
| Security Lead | Own security policy, threat modeling, review findings, incident response |
| Engineering Lead | Enforce secure coding standards, code review security checks |
| Developers | Follow OWASP controls, no secrets in code, report vulnerabilities |
| QA Lead | Security testing (DAST, access control, input validation) |
| DevOps/SRE | Infrastructure hardening, secrets management, patching |
| All staff | Report security concerns immediately |

## 4. Secure Development Lifecycle (SDLC)

1. **Requirements:** Security requirements captured (auth, RBAC, audit, encryption)
2. **Design:** Threat model (STRIDE), security architecture reviewed
3. **Implementation:** Secure coding standards, input validation, parameterized queries
4. **Verification:** SAST, dependency scan, container scan, DAST
5. **Release:** Security sign-off required before production deploy
6. **Operate:** Monitoring, alerting, incident response, patch management

## 5. Access Control

- Least privilege: users get minimum permissions needed
- RBAC enforced at API and database (RLS) levels
- MFA required for admin and manager roles
- Access reviewed quarterly; dormant accounts disabled after 90 days
- Privileged access logged and audited

## 6. Data Protection

- Encryption in transit: TLS 1.2+ everywhere
- Encryption at rest: AES-256 (database, backups, object storage)
- PII masked in logs; never logged in plaintext
- Passwords hashed with bcrypt/argon2
- Sensitive fields (MFA secrets) encrypted at rest
- GDPR right-to-erasure supported
- Data retention: tickets 7 years, audit logs 7 years, logs 30 days hot / 1 year cold

## 7. Vulnerability Management

- Dependency scanning: every CI build (Snyk, npm audit)
- Container scanning: every image build (Trivy)
- SAST: every PR (eslint-security, bandit)
- DAST: staging, pre-release (OWASP ZAP)
- Penetration test: annually + before major release
- Remediation SLAs: Critical 7 days, High 30 days, Medium 60 days, Low 90 days

## 8. Incident Response

| Severity | Examples | Response Time | Resolution Target |
|----------|----------|---------------|-------------------|
| Critical | Active breach, data exfiltration, ransomware | < 15 min | < 4 hours |
| High | Privilege escalation, auth bypass, XSS | < 1 hour | < 24 hours |
| Medium | Misconfiguration, information leak | < 4 hours | < 1 week |
| Low | Missing header, best practice violation | Next sprint | Next release |

All Critical/High incidents require a postmortem within 48 hours.

## 9. Reporting Vulnerabilities

- **Email:** security@itsm.ai (PGP encrypted preferred)
- **Scope:** All platform components
- **Reward:** Recognition in credits, swag (no monetary bounty program yet)
- **Response:** Acknowledge within 24 hours, initial assessment within 3 days
- **Disclosure:** Coordinated disclosure; 90-day remediation window before public disclosure

## 10. Compliance

- OWASP Top 10 (2021) — all risks addressed
- OWASP ASVS Level 2+
- GDPR principles (data minimization, right to erasure, breach notification 72h)
- ISO 27001-aligned controls (A.12 operations, A.13 communications, A.14 acquisition)

## 11. Policy Review

Reviewed annually or after any security incident. Version controlled in `docs/06-security/`.

---

**Approved by Security Lead:** ___________________  **Date:** __________
