# Release Evidence Template

Archive one copy of this document (populated) per release in `docs/05-devops/releases/`.

## Release metadata

| Field | Value |
|-------|-------|
| Release version | `1.0.0` |
| Git commit | `<sha>` |
| Release date | `YYYY-MM-DD` |
| Environment | `staging` / `production` |
| Deployed by | `<name>` |

## CI gate results

| Stage | Status | Artifact |
|-------|--------|----------|
| lint-backend | ☐ | `backend-lint.log` |
| lint-frontend | ☐ | `frontend-lint.log` |
| lint-ai | ☐ | `ai-lint.log` |
| test-backend | ☐ | `backend-test-report.xml` |
| test-frontend | ☐ | `frontend-test-report.xml` |
| test-ai | ☐ | `ai-coverage.xml` |
| integration-backend | ☐ | `integration-test-report.xml` |
| build-images | ☐ | image digests |
| security-deps | ☐ | `snyk-summary.md` |
| security-container | ☐ | `trivy-report.sarif` |
| sast | ☐ | `sast-results/` |
| gate | ☐ | `gate-passed` |

## Smoke tests

| Check | Result |
|-------|--------|
| API /health | ☐ |
| API /ready | ☐ |
| API /live | ☐ |
| AI /health | ☐ |
| Web root | ☐ |
| Auth login route | ☐ |

See `scripts/smoke/smoke-test.sh`.

## Deployment

| Item | Detail |
|------|--------|
| Deploy logs | `<link to workflow run>` |
| Smoke test output | `<link>` |
| Rollback tested | ☐ Yes / ☐ No |
| RTO achieved | `<minutes>` (target < 5) |

## Sign-off

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Engineering Lead | | | |
| Product Owner | | | |
| QA Lead | | | |
