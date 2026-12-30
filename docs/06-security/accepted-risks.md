# Accepted Security Risks

Documents known vulnerabilities that are accepted with mitigation, pending a future
dependency major-version upgrade. Reviewed each release cycle.

## Summary

| Scope | Critical | High | Moderate | Low | Notes |
|-------|----------|------|----------|-----|-------|
| API (apps/api) | 0 | 24 | 57 | 3 | Requires NestJS 10→12, zod 3→4, uuid 9→14, nodemailer 10→11 |
| Web (apps/web) | 0 | 6 | 3 | 0 | 6 high are `minimatch` nested in `@typescript-eslint/*` (dev dep) |

## Accepted risks

### API — High/Moderate (breaking-change remediation)

The following require breaking dependency upgrades and are **accepted with monitoring**
until a scheduled major-version migration:

- `@nestjs/core` 10.x → 12.x (breaking API surface changes)
- `zod` 3.x → 4.x (breaking schema API)
- `uuid` 9.x → 14.x (breaking import changes)
- `nodemailer` 10.x → 11.x (breaking changes)
- OpenTelemetry packages 0.x → 3.x (breaking instrumentation config)

**Mitigation:** `overrides` added to `apps/api/package.json` for transitive deps
(minimatch, decode-uri-component, fast-xml-parser, glob, qs, tmp, webpack).
`npm audit` re-run each CI build; gate fails only on critical/new high.

### Web — High (dev dependency only)

`minimatch` high severity findings are nested inside `@typescript-eslint/typescript-estree`
(a dev-only dependency, not shipped to production). `overrides` pins minimatch to ^9.0.0.

**Mitigation:** Not shipped to production; scheduled for `@typescript-eslint/*` v7+ upgrade.

## Review cycle

Re-evaluate at each minor release. When a dependency major version is adopted,
remove the corresponding entry here and update `REMEDIATION.md`.
