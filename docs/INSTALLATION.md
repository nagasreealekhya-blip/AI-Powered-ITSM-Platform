# Installation Guide — ResolveIQ

This guide covers local development (Windows/macOS/Linux), the zero-config SQLite mode, and the Docker stack.

---

## 1. Prerequisites

| Tool | Version | Required for |
|---|---|---|
| Node.js | ≥ 20 (tested on 24) | API + Web |
| npm | ≥ 10 | Workspaces |
| Docker Desktop + Compose v2 | recent | Optional Postgres/Redis stack |
| Ollama | recent | Optional local LLM (models already detected on this machine) |

---

## 2. Windows path with `&` — read this first

The physical folder is:

```
C:\xampp\htdocs\AI-Powered IT Service Management & Incident Resolution Platform
```

The `&` character is a command separator in `cmd.exe` and breaks npm `.cmd` shims (`tsc`, `vite`, `jest`, `prisma`, …).
The fix is a **directory junction** (the files do not move):

```powershell
New-Item -ItemType Junction -Path C:\dev\resolveiq `
  -Target "C:\xampp\htdocs\AI-Powered IT Service Management & Incident Resolution Platform"
```

Run every command from **`C:\dev\resolveiq`**. The junction is transparent to editors and Git.

> If you prefer the physical path, invoke CLIs through Node directly, e.g.
> `node ..\..\node_modules\typescript\bin\tsc -p tsconfig.json`, and use Docker for the full stack.

---

## 3. Local development (SQLite — no external services)

```powershell
cd C:\dev\resolveiq
npm install
npm run db:setup     # prisma generate + db push + seed
npm run dev          # concurrently runs API (:3001) and Web (:5173)
```

Then open:

- Web: <http://localhost:5173>
- API: <http://localhost:3001/api/v1>
- Swagger: <http://localhost:3001/api/docs>
- Health: <http://localhost:3001/health>

### Demo accounts (password `Resolve@123` for all)

| Role | Email |
|---|---|
| Administrator | `admin@resolveiq.local` |
| Manager | `manager@resolveiq.local` |
| Team lead | `lead@resolveiq.local` |
| Agent | `agent@resolveiq.local` |
| Agent (network) | `agent2@resolveiq.local` |
| End user | `user@resolveiq.local` |
| End user 2 | `user2@resolveiq.local` |
| Developer (end user) | `user3@resolveiq.local` |

### Useful scripts

```powershell
npm run dev              # API + Web in watch mode
npm run build            # shared -> api -> web production build
npm run build:api        # shared + API only
npm run build:web        # shared + Web only
npm run db:push          # sync Prisma schema to the DB
npm run db:seed          # (re)seed demo data
npm run db:reset         # force-reset schema + reseed
npm run test -w @resolveiq/api
node scripts/smoke-test.mjs          # 51 API end-to-end checks
npx playwright test --config apps/web/playwright.config.ts   # browser E2E
```

The API reads `apps/api/.env` (created from `.env.example`). SQLite data file:
`apps/api/prisma/resolveiq.db`. Delete it and re-run `npm run db:setup` for a clean slate.

---

## 4. Production-style Docker (PostgreSQL + Redis + Nginx)

```bash
cp .env.example .env       # edit JWT secrets
docker compose up --build
```

- Web (Nginx): <http://localhost:8080>
- API: <http://localhost:3001> · Swagger: <http://localhost:3001/api/docs>

The API container detects a `postgresql://` URL, switches the Prisma provider, generates the client,
pushes the schema and seeds on first start (controlled by `RUN_SEED`).

Optional local LLM sidecar:

```bash
docker compose --profile local-llm up --build
docker exec -it <ollama-container> ollama pull qwen3:4b
```

---

## 5. Local LLM (Ollama) without Docker

Ollama is installed on this machine with `qwen3:4b`, `qwen3:4b` and `qwen2.5-coder:3b`.
The API defaults to `qwen3:4b` and `http://localhost:11434`. Override in `apps/api/.env`:

```
AI_PROVIDER=local            # local | ollama | openai
AI_FALLBACK_CHAIN=local,ollama,openai
OLLAMA_MODEL=qwen3:4b
OPENAI_API_KEY=sk-...        # optional
```

The deterministic **local engine always works**, so the app is fully demoable offline.

---

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| `'Incident' is not recognized…` / tsc path errors | You are in the `&` path — use `C:\dev\resolveiq` |
| API boots but `Cannot find module '@nestjs/common'` | Stale/partial install — delete all `node_modules` and `package-lock.json`, then `npm install` |
| `Prisma … did not initialize yet` | Run `npm run db:generate` then `npm run db:push` |
| Web blank screen after pull | Rebuild: `npm run build -w @resolveiq/web`; hard-refresh |
| Port 3001/5173/4173 in use | Stop the old process or change `PORT` / Vite port |
| Ollama calls time out | The app automatically falls back to the local engine; check `ollama serve` and the model name |
