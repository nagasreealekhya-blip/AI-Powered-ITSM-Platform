# Dependency Audit Report (read-only audit)

**Status:** Historical counts only. Fresh `npm audit` / `pip audit` scans NOT executed during this read-only audit.

## Backend (NestJS, `apps/api/package-lock.json`)

| Metric | Value |
|--------|-------|
| Lockfile | Present (`apps/api/package-lock.json`) |
| Last reported vulnerabilities | 84 total: 3 low, 57 moderate, 24 high |
| Critical | 0 reported |
| High | 24 reported |
| Fixable without `--force` | Some (minimatch, decode-uri-component, fast-xml-parser, glob, qs, tmp, webpack via `overrides`) |
| Fixable only with `--force` | Breaking changes: NestJS 10→12, OpenTelemetry, zod 3→4, uuid 9→14, nodemailer 10→11, body-parser, multer, js-yaml, lodash |
| `overrides` in package.json | minimatch ^9.0.0, decode-uri-component ^0.2.2, fast-xml-parser ^4.4.1, glob ^10.4.1, qs ^6.12.1, tmp ^0.2.3, webpack ^5.94.0 |

**Assessment:** `REMEDIATION.md` explicitly warns: "Do NOT run `npm audit fix --force` blindly — will likely break the codebase extensively." Manual remediation package-by-package with testing is required.

## Frontend (React/Vite, `apps/web/package-lock.json`)

| Metric | Value |
|--------|-------|
| Lockfile | Present (`apps/web/package-lock.json`) |
| Last reported vulnerabilities | 16 total: 3 critical, 10 high, 3 moderate |
| Critical | 3 (reported resolved via `npm audit fix --force`: tinypool, esbuild, parse5 — breaking changes: vite 5→8, vitest 1→5, zod 3→4, jsdom 24→31, react-router-dom 6→7) |
| High remaining | 6 (all `minimatch`, nested inside `@typescript-eslint/typescript-estree`, a dev dependency) |
| Fixable without breaking | Not without upgrading `@typescript-eslint/*` (breaking) |

**Assessment:** 6 high vulnerabilities remain in dev dependencies; cannot be fixed without breaking `@typescript-eslint` upgrades. Document as accepted risk or upgrade with testing.

## AI service (Python, `apps/ai/requirements.txt`)

| Metric | Value |
|--------|-------|
| Requirements | `requirements.txt` and `requirements-lint.txt` present |
| Lockfile | No `requirements.lock` or `poetry.lock` found (non-reproducible installs) |
| Vulnerability scan | No `pip audit` / `safety` scan results found |

**Assessment:** No Python lockfile means `pip install -r requirements.txt` can resolve different versions across environments (not reproducible). Add a lockfile and run `pip audit`/`safety`.

## Root dependency issues

1. **No fresh audit performed.** Counts in `REMEDIATION.md`/`quality-scorecard.md` are historical.
2. **Breaking changes required.** All high/critical API vulns need major version upgrades with code changes and regression testing.
3. **`--force` already used on frontend.** `npm audit fix --force` was applied (per `REMEDIATION.md`), which can introduce incompatibilities — verify with `npm ls` and test runs.
4. **No container image scanning results.** Trivy referenced in CI but no scan artifacts.
5. **No secrets scan.** No evidence `git-secrets`/`gitleaks` run to confirm no secrets committed.

## Required (W0)

- [ ] Run `npm audit --prefix apps/api` and `npm audit --prefix apps/web`; record current counts.
- [ ] Run `pip audit` or `safety` on `apps/ai/requirements.txt`; record results.
- [ ] Generate Python lockfile (`requirements.lock` or `poetry.lock`) for reproducible AI installs.
- [ ] Fix safe (non-breaking) vulnerabilities first (minimatch, decode-uri-component, etc.).
- [ ] Manually upgrade breaking-change packages one at a time with testing; document any accepted-risk vulnerabilities.
- [ ] Target before release: 0 critical, 0 high; moderate documented/accepted.
- [ ] Add Trivy + Snyk (or npm audit) to CI and commit scan summaries.
- [ ] Add secrets scanning to CI.

## Acceptance criteria

- [ ] Fresh audit reports saved under `docs/06-security/`.
- [ ] 0 critical, 0 high unresolved vulnerabilities at release.
- [ ] `npm ci` works from lockfiles (clean installation).
- [ ] AI installs reproducible via lockfile.
