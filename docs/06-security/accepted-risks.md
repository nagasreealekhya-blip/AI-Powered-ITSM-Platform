# Accepted Security Risks

Documents known vulnerabilities that are accepted with mitigation, pending a future
dependency major-version upgrade. Reviewed each release cycle.

## Summary

| Scope | Critical | High | Moderate | Low | Notes |
|-------|----------|------|----------|-----|-------|
| API production deps (`--omit=dev`) | 0 | 13 | 54 | 0 | Requires NestJS 10→12, zod 3→4, nodemailer 6→7+, minio upgrade, opentelemetry upgrade |
| API dev deps | 0 | 0 | 0 | 0 | — |
| Web production deps (`--omit=dev`) | 0 | 0 | 0 | 0 | Clean |
| Web dev deps | 0 | 6 | 0 | 0 | 6 high are `minimatch` nested in `@typescript-eslint/*` (dev dep) |

Fresh scan date: 2026-12-30 (`npm audit --omit=dev --audit-level=high`).
Historical counts from REMEDIATION.md (84 high) are stale.

## Accepted risks — API production deps (breaking-change remediation)

The following require breaking dependency upgrades and are **accepted with monitoring**
until a scheduled major-version migration (W1 work):

| Package | Current | Required fix | Breaking? | Reason |
|---------|---------|-------------|-----------|--------|
| `@nestjs/config` | ^3.0.0 | 12.1.2+ | Yes | NestJS 12 migration |
| `@nestjs/platform-express` | ^10.0.0 | 12.8.0+ | Yes | NestJS 12 migration |
| `@nestjs/swagger` | ^7.0.0 | 12.2.0+ | Yes | NestJS 12 migration |
| `@opentelemetry/sdk-node` | ^0.53.0 | latest 1.x/3.x | Yes | Deprecated; use @opentelemetry/sdk-trace |
| `@opentelemetry/sdk-trace-node` | (transitive) | latest | Yes | Deprecated package |
| `@opentelemetry/propagator-jaeger` | (transitive) | latest | Yes | Deprecated package |
| `decode-uri-component` | ^0.2.2 | fixed in 0.2.2 | No | Override applied; may be stale advisory |
| `lodash` | ^4.17.21 | no patch exists | Yes | No patched lodash release; remove dep or upgrade dependents |
| `minio` | ^7.1.3 | latest 7.x | No | Patch upgrade available |
| `multer` | ^2.0.0 | 2.1.0+ | No | Patch upgrade available |
| `nodemailer` | ^6.9.0 | 7.0.7+ | Yes | Major version change |
| `query-string` | ^7.1.3 | 9.4.2+ | Yes | Major version change |
| `zod` | ^3.22.0 | 4.6.7+ | Yes | Breaking schema API |

### Patch-level fixes available now (apply in W1)
- `minio` → latest 7.x patch
- `multer` → ^2.1.0
- `@opentelemetry/*` → migrate to `@opentelemetry/sdk-trace` (non-deprecated)

### Mitigations already applied (W0)
- `overrides` in `apps/api/package.json` for transitive deps:
  `body-parser` (^1.20.6), `decode-uri-component` (^0.2.2), `fast-xml-parser` (^4.4.1),
  `glob` (^10.4.1), `js-yaml` (^4.1.0), `lodash` (^4.17.21), `minimatch` (^9.0.0),
  `qs` (^6.12.1), `query-string` (^7.1.3), `tmp` (^0.2.3), `webpack` (^5.94.0)
- `npm audit --omit=dev --audit-level=high` run in CI (currently `continue-on-error: true` — make blocking in W1)

## Accepted risks — Web dev deps (6 high, dev-only)

`minimatch` high severity findings are nested inside `@typescript-eslint/typescript-estree`
(a dev-only dependency, not shipped to production). `overrides` pins minimatch to ^9.0.0.

**Mitigation:** Not shipped to production; scheduled for `@typescript-eslint/*` v7+ upgrade.

## Review cycle

Re-evaluate at each minor release. When a dependency major version is adopted,
remove the corresponding entry here and update `REMEDIATION.md`.
