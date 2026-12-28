# Coding Standards — Enterprise AI-Powered ITSM Platform

## 1. Purpose

Ensure the codebase is clean, consistent, maintainable, and production-grade. All code must pass review against these standards before merging to `main`.

## 2. Language Standards

| Language | Version | Formatter | Linter |
|----------|---------|-----------|--------|
| TypeScript (Backend) | 5.x | Prettier | ESLint + @nestjs/eslint |
| TypeScript (Frontend) | 5.x | Prettier | ESLint + React hooks rules |
| Python (AI service) | 3.11 | Black + isort | Ruff / flake8 |
| SQL | — | — | — |
| Shell / YAML / JSON | — | Prettier | — |

## 3. TypeScript/NestJS Conventions

### 3.1 File naming
- `kebab-case` for files: `ticket.service.ts`, `ticket.controller.ts`, `create-ticket.dto.ts`
- `PascalCase` for classes/interfaces: `TicketService`, `CreateTicketDto`
- `camelCase` for functions, variables, methods

### 3.2 Module structure (per feature)
```
modules/tickets/
  ├── tickets.module.ts
  ├── tickets.controller.ts
  ├── tickets.service.ts
  ├── dto/
  │   ├── create-ticket.dto.ts
  │   ├── update-ticket.dto.ts
  │   └── ticket-response.dto.ts
  ├── entities/
  │   └── ticket.entity.ts
  ├── repositories/
  │   └── ticket.repository.ts
  ├── guards/
  │   └── ticket-ownership.guard.ts
  └── ticket.module.ts
```

### 3.3 Controllers
- One controller per resource
- Use NestJS decorators: `@Controller`, `@Get`, `@Post`, `@Put`, `@Patch`, `@Delete`, `@Query`, `@Body`, `@Param`, `@UseGuards`
- Return DTOs, never entities
- HTTP status codes explicit: `@HttpCode(201)`, `@HttpCode(204)`

### 3.4 Services
- Business logic lives in services (not controllers)
- Inject repositories via constructor
- Methods are single-responsibility, < 50 lines where possible
- Throw `NotFoundException`, `ForbiddenException`, `BadRequestException` from NestJS

### 3.5 DTOs & Validation
- All API input uses class-validator DTOs: `@IsString()`, `@IsUUID()`, `@IsEnum()`, `@IsNotEmpty()`, `@MaxLength()`
- Use `@ApiProperty()` (Swagger) on every DTO field
- Use `ValidationPipe` globally with `whitelist: true`, `forbidNonWhitelisted: true`

### 3.6 Error Handling
- Global exception filter converts errors to RFC 7807 Problem Details
- Never return raw stack traces to client
- Log errors server-side with correlationId

### 3.7 Guards & Interceptors
- `AuthGuard` (JWT), `RolesGuard` (RBAC), `PermissionsGuard`
- `LoggingInterceptor` (correlationId, duration)
- `TransformInterceptor` (wrap response in `{ data, meta }`)

### 3.8 Database
- Use TypeORM or Prisma (decision pending ADR)
- Entities: `CreateDateColumn`, `UpdateDateColumn`, soft deletes
- All queries via repository (no raw SQL unless documented in ADR)
- Migrations versioned, tested

### 3.9 Async
- Prefer `async/await` over promises/callbacks
- Handle all promise rejections (try/catch or `.catch()`)
- No floating promises

## 4. Python/AI Service Conventions

### 4.1 Style
- PEP 8, Black formatting (line length 88)
- isort for imports
- Type hints on all public functions (`from __future__ import annotations`)
- Docstrings (Google style) on all public modules/classes/functions

### 4.2 FastAPI
- Pydantic v2 models for request/response validation
- `APIRouter` per capability (triage, predict, chatbot, eval)
- Dependency injection for DB, model loader, logger
- HTTPException for errors with proper status codes
- BackgroundTasks for async jobs

### 4.3 ML
- Deterministic: set seeds (`np.random.seed`, `torch.manual_seed`)
- Model versioning in code + metadata
- No training in production service (inference only)
- Confidence scores returned on every prediction

## 5. React/TypeScript Frontend Conventions

### 5.1 Components
- Functional components + hooks only (no class components)
- PascalCase components: `TicketList.tsx`, `TicketForm.tsx`
- Props typed with TypeScript interfaces
- Use `React.memo` only when profiling shows benefit

### 5.2 State
- Server state: TanStack Query (`useQuery`, `useMutation`)
- Client state: Zustand (minimal, only for UI state like sidebar, theme)
- Form state: React Hook Form + Zod validation

### 5.3 Styling
- Tailwind CSS utility classes
- No arbitrary values where design system tokens exist
- Responsive: mobile-first (`sm:`, `md:`, `lg:`)
- Dark mode support (class-based)

### 5.4 Accessibility (WCAG 2.1 AA)
- All interactive elements keyboard accessible
- ARIA labels on custom components
- Color contrast ≥ 4.5:1 (normal), ≥ 3:1 (large)
- Focus visible states
- Alt text on images
- Label associated with every input

### 5.5 API Client
- Typed fetch/axios wrapper with automatic auth header
- Request/response interceptors for 401 → refresh token
- Error normalization to RFC 7807 shape
- Cancel tokens on unmount

## 6. Git & Commit Standards

### 6.1 Branching
- `main` = production-ready, protected
- Feature branches: `feature/TICKET-123-description`
- Bugfix branches: `fix/TICKET-123-description`
- Never push directly to `main` (PR required)

### 6.2 Commit messages (Conventional Commits)
```
type(scope): subject

body (optional)
footer (optional)
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`, `ci`, `build`, `revert`

Example: `feat(tickets): add AI triage suggestions on ticket creation`

### 6.3 PR Requirements
- Title follows conventional commit format
- Description: what, why, how to test, screenshots (for UI)
- Linked issue/ticket
- ≥ 1 peer approval
- CI green
- No `console.log` / `debugger` / commented-out code
- CHANGELOG updated if user-facing

## 7. Code Review Checklist

- [ ] Logic correct per requirements
- [ ] All acceptance criteria met
- [ ] Unit tests added/updated, passing
- [ ] Integration/E2E tests for API/UI changes
- [ ] Error handling complete
- [ ] Security: input validated, authorization checked, no secrets
- [ ] Accessibility: ARIA, contrast, keyboard
- [ ] Performance: no N+1 queries, no large renders
- [ ] Documentation: OpenAPI updated, README if needed
- [ ] Naming consistent with standards

## 8. Forbidden Practices

- No `any` type without documented justification (TODO comment with ticket)
- No `eval()` / `dangerouslySetInnerHTML` without sanitization
- No hardcoded secrets, API keys, or credentials
- No `console.log` in production code
- No commented-out code blocks left in files
- No direct DOM manipulation in React (use refs/semantic)
- No blocking synchronous file/DB calls in async endpoints
- No tests that depend on other tests (no ordering assumptions)

## 9. Enforcement

- ESLint + Prettier run on pre-commit (husky + lint-staged)
- `tsc --noEmit` in CI
- Coverage thresholds enforced in CI
- Code review required for all PRs

---

**Engineering Lead:** ___________________  **Date:** __________
