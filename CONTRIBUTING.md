# Contributing to the AI-Powered ITSM Platform

Thanks for your interest in improving **ResolveIQ**! This guide gets you set up
and explains the conventions used in this repository.

> 📚 The full documentation map is in [docs/INDEX.md](docs/INDEX.md).

## Code of conduct

Be respectful, constructive and collaborative. Treat security reports
privately as described in [SECURITY.md](SECURITY.md).

## Development setup

The supported way to run the whole stack is Docker Compose:

```bash
git clone https://github.com/nagasreealekhya-blip/AI-Powered-ITSM-Platform.git
cd AI-Powered-ITSM-Platform
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
docker compose up -d --build
docker compose exec api npm run migration:run
docker compose exec api npm run seed
```

For service-level development you will need:

- **Node.js 20 LTS** (API) and **Node.js 22** (web / Vite 8)
- **Python 3.11** (AI service)
- PostgreSQL 15, Redis 7, RabbitMQ and MinIO (or use the Compose stack)

See the [README](README.md#-quick-start-docker-compose) and the
[Deployment Guide](docs/05-devops/deployment-guide.md) for details.

## Project structure

- `apps/api` — NestJS modular monolith (`src/modules/*` bounded contexts)
- `apps/web` — React + Vite + Tailwind SPA
- `apps/ai` — FastAPI AI microservice
- `docs/` — all project documentation (start at `docs/INDEX.md`)
- `k8s/`, `infra/`, `docker/`, `scripts/`, `.github/workflows/` — delivery assets

## Branching & commits

- Branch from `main`; use descriptive names such as
  `feature/incident-duplicate-detection`, `fix/sla-worker-timezone`,
  `docs/readme-refresh`.
- Use **[Conventional Commits](https://www.conventionalcommits.org/)**:
  `feat(scope): …`, `fix(scope): …`, `docs: …`, `test: …`, `refactor: …`,
  `chore: …`, `ci: …`.
- Keep commits focused and reviewable.

## Coding standards

Follow the [Coding Standards](docs/03-development/coding-standards.md). In
short:

- TypeScript strictness where configured; no unused variables.
- Controllers stay thin; put logic in services; use DTOs + validation.
- Keep tenant isolation and authorization checks explicit.
- Do not commit secrets, `.env` files, `node_modules/`, `dist/` or build logs.
- Run format/lint before pushing (Husky + lint-staged are configured).

## Tests

Please add or update tests with your change.

```bash
npm test                                   # API + web workspaces
npm run test:unit -w apps/api              # API unit tests
npm run test:integration -w apps/api       # API integration tests
npm run test:unit -w apps/web              # frontend unit tests
npm run test:e2e -w apps/web               # Playwright (run: npx playwright install)
cd apps/ai && pytest                       # AI service tests
```

The project's audits note that CI has not always been green and that some
suites are present but not fully verified. If your change touches a failing
area, please note it in the PR and, where possible, add a regression test.

## Documentation

If you change behavior, configuration, endpoints or deployment, update the
relevant document under `docs/` and, if you add a new Markdown file, add it to
[docs/INDEX.md](docs/INDEX.md). Keep the README accurate.

## Pull requests

1. Ensure the change builds and relevant tests pass locally.
2. Push your branch and open a PR against `main`.
3. Describe **what** changed, **why**, how it was tested, and any
   migration/config impact.
4. Link related issues and update docs/audit notes when relevant.
5. Respond to review feedback; keep the PR up to date with `main`.

By contributing, you agree that your contributions are licensed under the
[MIT License](LICENSE).
