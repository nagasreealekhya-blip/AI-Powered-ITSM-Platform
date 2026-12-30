# 08 — Dependency Audit Report

**Scan date:** 2026-12-30 (fresh `npm audit` against registry)
**Locations:** `apps/api/package-lock.json` (pre-existing local modification warning noted),
`apps/web/package-lock.json`, `apps/ai/requirements.txt` (pinned, not OSV-scanned in this audit).

## 1. Summary

| Scope | Total | Critical | High | Moderate | Low | Notes |
|---|---:|---:|---:|---:|---:|---|
| API all deps | 106 | 0 | 15 | 91 | 0 | `REMEDIATION.md` historical 84 is stale |
| API production deps (`--omit=dev`) | 68 | 0 | 14 | 54 | 0 | Runtime exposure significant |
| Web all deps | 6 | 0 | 6 | 0 | 0 | All dev-only `@typescript-eslint/*`/minimatch chain |
| Web production deps (`--omit=dev`) | 0 | 0 | 0 | 0 | 0 | Clean production set |
| AI Python requirements | Not scanned | — | — | — | — | Versions pinned; run `pip-audit` in CI (missing) |

## 2. API high-severity packages observed in audit output

- `@nestjs/config` (via lodash)
- `@nestjs/platform-express` (via body-parser, multer)
- `@nestjs/swagger` (via js-yaml, lodash)
- `@opentelemetry/propagator-jaeger`, `@opentelemetry/sdk-trace-node`
- `body-parser`, `decode-uri-component`, `js-yaml`, `lodash`, `minio`, `multer`, `nodemailer`,
  `picomatch`, `query-string` (via decode-uri-component), `zod`
- Also many moderate via `@nestjs/core` chain (advisory GHSA-36xv-jgw5-4q75 etc.)

Most fixes require breaking major upgrades (`npm audit fix --force`): NestJS 10 -> 12,
zod 3 -> 4, uuid 9 -> 14, nodemailer 10/6 -> 11, OTel 0.52 -> newer, multer/body-parser updates.
`package.json` already has `overrides` for minimatch, decode-uri-component, fast-xml-parser, glob,
qs, tmp, webpack, but the lockfile still shows high findings (e.g., decode-uri-component via
query-string, lodash, etc.), meaning overrides don't cover all paths or lockfile is stale.

## 3. Web high-severity chain

All 6 highs are in the dev toolchain: `@typescript-eslint/eslint-plugin`, `parser`,
`typescript-estree`, `type-utils`, `utils`, and `minimatch`. `npm audit` reports `fixAvailable: true`
but fixing requires major `@typescript-eslint` upgrades incompatible with current ESLint 8 rules
potentially. `REMEDIATION.md` documents this. Web production deps are clean.

## 4. CI security behavior

- `security-deps`: `npm audit --prefix apps/api --production --audit-level=high` has
  `continue-on-error: true` -> cannot gate.
- Snyk action `continue-on-error: true`, `@master` unpinned, requires token secret.
- `security-container`: Trivy scans `docker://ghcr.io/.../itsm-api:sha-...` but `build-images` has
  `push: false` -> image not in registry; likely fails or scans nothing. Only API image, not AI/Web.
- No pip-audit / `npm audit` for web in CI; no Dependabot/Renovate config in repo.
- No secret scanning (gitleaks/trufflehog) in CI.
- No SBOM generation.

## 5. Remediation plan (package-by-package, with tests)

1. API: upgrade in isolated PRs on a branch: NestJS 10 -> 11/12 compatibility check, `multer`
   2.x latest, `nodemailer` current, `minio` current, `zod` 4 (code uses zod? mostly Joi/class-validator;
   check usage before), `lodash` override, `body-parser` via Nest platform-express, OTel SDK
   upgrade, `js-yaml` override. Run `tsc`, unit tests, build after each.
2. Add `overrides` or direct dependency bumps for transitive `decode-uri-component`, `lodash`,
   `js-yaml`, `picomatch`.
3. Web: upgrade `@typescript-eslint/*` to latest compatible with ESLint 8 or migrate to ESLint 9
   flat config; re-run `eslint`, `tsc`, `vitest`, `vite build`.
4. AI: add `pip-audit -r requirements.txt` CI check; separate requirements-lint already exists.
5. Make `npm audit --omit=dev --audit-level=high` blocking in CI; enable Dependabot; track
   accepted risks in `docs/06-security/accepted-risks.md` with expiry dates.

## 6. Acceptance criteria

- Production dependency audit: 0 critical/high for API and Web.
- Dev dependency high findings: fixed, or documented accepted risks with owner/expiry.
- Lockfiles committed and in sync; `npm ci` works from clean checkout for api and web.
- CI security jobs blocking and producing artifacts; Trivy scans actually built images for all three
  services.

## 7. Required evidence

Before/after `npm audit --json` files, CI logs, Snyk/Trivy scan artifacts, test/build results for
upgraded dependency sets.
