# Recommended Repository Folder Structure

```
AI-Powered IT Service Management & Incident Resolution Platform/
├── .github/
│   └── workflows/
│       ├── ci.yml              # lint, test, build, scan
│       ├── cd-staging.yml      # deploy to staging
│       └── cd-production.yml   # deploy to production (approval-gated)
├── docker/
│   ├── api.Dockerfile          # NestJS API multi-stage
│   ├── ai.Dockerfile           # FastAPI AI service multi-stage
│   ├── nginx.conf              # API gateway / reverse proxy
│   └── compose/
│       ├── docker-compose.yml  # full local stack
│       └── docker-compose.override.yml
├── apps/
│   ├── api/                    # NestJS backend (modular monolith)
│   │   ├── src/
│   │   │   ├── app.module.ts
│   │   │   ├── main.ts
│   │   │   ├── common/                 # guards, interceptors, pipes, filters, decorators
│   │   │   ├── config/                 # env validation (config module)
│   │   │   ├── database/               # typeorm/prisma config, migrations
│   │   │   ├── modules/
│   │   │   │   ├── auth/               # AuthModule (jwt, mfa, rbac, audit)
│   │   │   │   ├── incidents/          # IncidentModule
│   │   │   │   ├── problems/
│   │   │   │   ├── changes/
│   │   │   │   ├── sla/
│   │   │   │   ├── catalog/
│   │   │   │   ├── kb/
│   │   │   │   ├── analytics/
│   │   │   │   └── ai-client/          # calls FastAPI AI service
│   │   │   └── modules/*/              # each: controller, service, dto, entity, repository, module.ts
│   │   ├── test/
│   │   │   ├── unit/                   # service unit tests
│   │   │   └── integration/            # API contract tests (supertest)
│   │   ├── nest-cli.json
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── ai/                         # FastAPI AI microservice
│   │   ├── app/
│   │   │   ├── main.py
│   │   │   ├── api/v1/               # triage, predict, chatbot, article-gen
│   │   │   ├── models/               # sklearn / sentence-transformers wrappers
│   │   │   ├── services/             # inference logic
│   │   │   └── eval/                 # offline evaluation harness
│   │   ├── tests/
│   │   ├── requirements.txt
│   │   └── Dockerfile
│   └── web/                        # React frontend (Vite)
│       ├── src/
│       │   ├── components/           # shared UI (design system)
│       │   ├── pages/                # route-level pages
│       │   ├── hooks/                # custom hooks (tanstack query)
│       │   ├── services/             # API client (axios/fetch)
│       │   ├── store/                # zustand
│       │   ├── lib/                  # utils, validation (zod)
│       │   └── types/                # shared TS types
│       ├── tests/
│       │   ├── unit/
│       │   └── e2e/                  # playwright
│       ├── index.html
│       ├── vite.config.ts
│       └── package.json
├── docs/
│   ├── 01-discovery/               # charter, personas, problems, requirements, ACs
│   ├── 02-architecture/            # tech stack, system arch, folder structure, ADRs
│   ├── 03-development/             # coding standards, API guide
│   ├── 04-testing/                 # test strategy, plan
│   ├── 05-devops/                  # CI/CD, docker, deployment, monitoring
│   ├── 06-security/                # security policy, OWASP, threat model
│   ├── 07-documentation/           # API, user guide, admin guide
│   └── 08-audit/                   # quality scorecard, audit reports
├── infra/
│   ├── k8s/                        # (optional) production manifests
│   ├── prometheus/
│   ├── grafana/
│   └── loki/
├── scripts/
│   ├── seed.ts                     # seed database
│   └── migrate.ts                  # run migrations
├── .env.example
├── .env.development
├── .eslintrc.js
├── .prettierrc
├── docker-compose.yml              # root convenience
├── README.md
└── package.json                    # root workspace (optional)
```

## Key Conventions

- **Feature-first folder organization:** Each domain module owns its controller, service, DTO, entity, and repository.
- **No barrel exports** in feature modules (avoid circular imports, clearer dependencies).
- **DTOs for all API input/output:** class-validator decorators for validation; never expose entities directly.
- **Entities never cross module boundaries:** Use DTOs or read models for inter-module communication.
- **Tests colocated or in `/test` mirroring `src` structure.**
