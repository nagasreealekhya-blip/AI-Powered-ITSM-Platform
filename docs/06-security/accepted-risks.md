# Accepted Security Risks

Documents known vulnerabilities that are accepted with mitigation, pending a future
dependency major-version upgrade. Reviewed each release cycle.

## Summary

| Scope | Critical | High | Moderate | Low | Notes |
|-------|----------|------|----------|-----|-------|
| API production deps (`--omit=dev`) | 0 | 14 | 54 | 0 | Requires NestJS 10→12 (3 vulns), opentelemetry migration (3 vulns), lodash (no patch) |
| API dev deps | 0 | 0 | 0 | 0 | — |
| Web production deps (`--omit=dev`) | 0 | 0 | 0 | 0 | Clean |
| Web dev deps | 0 | 6 | 0 | 0 | 6 high are `minimatch` nested in `@typescript-eslint/*` (dev dep) |

Fresh scan date: 2026-12-30 (`npm audit --omit=dev --audit-level=high`).
Historical counts from REMEDIATION.md (84 high) are stale.

## Completed in W1 (no longer accepted risks)

| Package | Before | After | Action |
|---------|--------|-------|--------|
| `zod` | ^3.22.0 | ^4.0.0 | Upgraded — not used in source code |
| `nodemailer` | ^6.9.0 | ^7.0.0 | Upgraded — email service uses createTransport/Transporter |
| `minio` | ^7.0.0 | ^7.1.4 | Upgraded to latest 7.x patch |
| `query-string` | ^7.1.3 (override) | ^9.5.1 (direct) | Removed from overrides, upgraded direct dep |
| `multer` | ^2.0.0 | ^2.5.0 | Upgraded direct dependency |

## Accepted risks — API production deps (breaking-change remediation)

The following require breaking dependency upgrades and are **accepted with monitoring**
until a scheduled major-version migration:

| Package | Current | Required fix | Breaking? | Reason |
|---------|---------|-------------|-----------|--------|
| `@nestjs/config` | ^3.0.0 | 12.1.2+ | Yes | NestJS 12 migration |
| `@nestjs/platform-express` | ^10.0.0 | 12.8.0+ | Yes | NestJS 12 migration |
| `@nestjs/swagger` | ^7.0.0 | 12.2.0+ | Yes | NestJS 12 migration |
| `@opentelemetry/sdk-node` | ^0.53.0 | latest 1.x/3.x | Yes | Deprecated; use @opentelemetry/sdk-trace |
| `@opentelemetry/sdk-trace-node` | (transitive) | latest | Yes | Deprecated package |
| `@opentelemetry/propagator-jaeger` | (transitive) | latest | Yes | Deprecated; no longer supported |
| `lodash` | ^4.17.21 | no patch exists | Yes | No patched lodash release (4.17.21 is final) |

### NestJS 12 migration — NOT attempted

NestJS 10→12 would fix 3 vulnerabilities (@nestjs/config, @nestjs/platform-express,
@nestjs/swagger) but **breaks the Jest test infrastructure** because NestJS 12 packages
are ESM-only and incompatible with the current ts-jest CommonJS setup.

Attempted migration and reverted because:
- `ts-jest` with ESM support (`extensionsToTreatAsEsm`, `useESM`, `--experimental-vm-modules`)
  causes `reflect-metadata` (a CommonJS-only package) to fail resolution
- This requires significant Jest reconfiguration beyond incremental changes

**Plan:** Schedule as a separate initiative. When attempted, configure Jest for ESM
support and re-run all 335 unit tests to verify no regressions.

### OpenTelemetry migration

`@opentelemetry/sdk-node`, `@opentelemetry/sdk-trace-node`, and
`@opentelemetry/propagator-jaeger` are deprecated packages. Migration to
`@opentelemetry/sdk-trace` is required but was not completed due to version
compatibility issues (no stable v3.x available at time of audit).

### lodash

No patched release of lodash exists (4.17.21 is the final version). Options:
- Remove lodash dependency entirely (it's used transitively by @nestjs/swagger)
- Or accept the risk with mitigations (overrides applied)

## Patch-level fixes applied (no override needed)

- `multer` → ^2.5.0 (direct dependency, latest 2.x)
- `minio` → ^7.1.4 (latest 7.x patch)
- `nodemailer` → ^7.0.0 (latest 7.x)
- `zod` → ^4.0.0 (not used in source, safe upgrade)
- `query-string` → ^9.5.1 (direct dependency)

## Mitigations already applied

- `overrides` in root `package.json` and `apps/api/package.json` for transitive deps:
  `body-parser` (^1.20.6), `decode-uri-component` (^0.2.2), `fast-xml-parser` (^4.4.1),
  `glob` (^10.4.1), `js-yaml` (^4.1.0), `lodash` (^4.17.21), `minimatch` (^9.0.0),
  `picomatch` (^3.0.0), `qs` (^6.12.1), `tmp` (^0.2.3), `webpack` (^5.94.0)
- `npm audit --omit=dev --audit-level=high` is **blocking** in CI (removed `continue-on-error`)

## Accepted risks — Web dev deps (6 high, dev-only)

`minimatch` high severity findings are nested inside `@typescript-eslint/typescript-estree`
(a dev-only dependency, not shipped to production). `overrides` pins minimatch to ^9.0.0.

**Mitigation:** Not shipped to production; scheduled for `@typescript-eslint/*` v7+ upgrade.

## Review cycle

Re-evaluate at each minor release. When a dependency major version is adopted,
remove the corresponding entry here and update `REMEDIATION.md`.
