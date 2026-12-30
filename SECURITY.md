# Security Policy

## Supported versions

This project is developed in the open on `main`. Security fixes are applied to
the latest `main` branch; there are no long-term-support release branches at
this time.

## Reporting a vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

To report a security issue privately, use one of the following:

1. **GitHub private vulnerability reporting / Security Advisories** for this
   repository: open the **Security** tab → **Report a vulnerability** (if
   enabled by the maintainer).
2. Contact the repository owner through their
   [GitHub profile](https://github.com/nagasreealekhya-blip).

The full security policy — including SDLC controls, access control, data
protection, vulnerability-management SLAs and incident response — is maintained
at
[`docs/06-security/security-policy.md`](docs/06-security/security-policy.md).
That document lists `security@itsm.ai` as the project's formal contact; for this
hosted portfolio repository, the GitHub routes above are the reliable way to
reach the maintainer.

## What to include

- A description of the issue and its impact
- Steps to reproduce (or a proof of concept)
- Affected component (`apps/api`, `apps/web`, `apps/ai`, infrastructure, …)
- Any suggested remediation

You can expect an acknowledgement within a few days. Please allow reasonable
time to investigate and remediate before any public disclosure.

## Security posture & known limitations

This is an evidence-driven engineering/portfolio project. Its audits document
known gaps rather than claiming guaranteed production security:

- [Security architecture](docs/02-architecture/security-architecture.md)
- [Security headers](docs/06-security/security-headers.md)
- [Security scan report](docs/06-security/security-scan-report.md)
- [Accepted risks](docs/06-security/accepted-risks.md)
- [Quality scorecard](docs/08-audit/quality-scorecard.md) and the
  [2026-12-30 audits](docs/08-audit/verified-audit-2026-12-30/README.md)

Do not deploy this system with the default development secrets. Supply strong
secrets through environment variables or a secret manager, and review the
[deployment guide](docs/05-devops/deployment-guide.md).
