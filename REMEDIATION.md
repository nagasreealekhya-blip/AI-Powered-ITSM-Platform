# Remediation Runbook: 7.5 → 9.5+

**Goal:** Reach release gate (overall ≥ 9.5, all categories ≥ 9.0, none below 8.0).  
**Current overall:** 7.5 / 10  
**Target:** 9.5 / 10

Work through P0 → P1 → P2 in order. Do not skip P0 items — they are trust foundations.

---

## P0 — Trust Foundations (do first, low effort)

### P0.1 Add dependency lockfiles (reproducible builds)
**Problem:** No `package-lock.json` / `pnpm-lock.yaml` committed. Builds are not reproducible; `npm ci` in Dockerfiles will fail or drift.

**Action:**
```bash
# From repo root
cd apps/api && npm install --package-lock-only && cd ..
cd apps/web && npm install --package-lock-only && cd ..
```
Commit the two generated `package-lock.json` files (one per workspace). Do the same for the AI service with `pip freeze > requirements.txt` (pin exact versions) if not already pinned.

**Why:** Enables `npm ci` (clean, reproducible, faster CI) and satisfies scorecard items 1.4/2.7.

### P0.2 Remove hardcoded secrets from docker-compose.yml
**Problem:** `docker-compose.yml` commits `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `MINIO_ROOT_PASSWORD`, DB passwords in plain text. Violates scorecard 1.9 / 2.10.

**Action:**
1. Replace secret values in `docker-compose.yml` with variable references:
   ```yaml
   JWT_ACCESS_SECRET: ${JWT_ACCESS_SECRET}
   JWT_REFRESH_SECRET: ${JWT_REFRESH_SECRET}
   MINIO_ROOT_USER: ${MINIO_ROOT_USER}
   MINIO_ROOT_PASSWORD: ${MINIO_ROOT_PASSWORD}
   POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
   ```
2. Ensure `.env` (real values) is gitignored — it already is (`.env`, `*.env`), but double-check `.env.development` isn't accidentally committed with real secrets.
3. Add a "generate secrets" snippet to README:
   ```bash
   openssl rand -base64 32   # JWT_ACCESS_SECRET
   openssl rand -base64 32   # JWT_REFRESH_SECRET
   ```

### P0.3 Fill the scorecard honestly (done — keep it current)
The scorecard (`docs/08-audit/quality-scorecard.md`) is now filled with honest ✓/◐/?/✗ marks. **Re-audit after every P1/P2 change** and update the marks/scores. Do not pad marks to reach 10.

### P0.4 Commit the LICENSE (done)
MIT `LICENSE` added. README already references it — now the file exists.

---

## P1 — Verification (medium effort, raises score most)

### P1.1 Run the test suite and fix failures
**Target:** Scorecard category 4 (Testing & QA) 7 → 9.

```bash
# Backend
cd apps/api && npm run test:cov
# Frontend
cd apps/web && npm run test:unit
# AI
cd apps/ai && pytest
# E2E
cd apps/web && npm run test:e2e
```

Fix any failures until green. Commit coverage reports (or at least confirm coverage thresholds are met: backend ≥ 70% lines/functions/branches/statements).

### P1.2 Verify CI/CD pipelines actually pass
**Target:** Scorecard category 8 (Release Confidence) 7 → 9.

Push a feature branch and confirm GitHub Actions `ci.yml` runs green end-to-end (lint → test → build → scan). If scans fail (Snyk/Trivy find criticals), fix dependencies before merging.

Add CI status badges to README once passing — visible evidence for interviewers.

### P1.3 Compile/type-check all services
**Target:** Scorecard category 1 (Engineering Quality) 8 → 9.

```bash
cd apps/api && npx tsc --noEmit
cd apps/web && npx tsc --noEmit
```
Fix type errors. This verifies scorecard item 1.5 ("Type safety end-to-end").

### P1.4 Decide the AI chatbot / LLM story
**Target:** Scorecard category 6 (AI Capabilities) 8 → 9.

`AI_ENABLE_LLM=false` means the chatbot and "AI-assisted KB generation" are placeholders. Choose one:
- **Option A:** Integrate a real LLM (OpenAI/Azure/an local model) behind the chatbot endpoint and KB generation. Mark scorecard 6.5/6.6 as ✓.
- **Option B:** Keep it rule-based/scaffold and update README + scorecard to state: *"Chatbot is rule-based scaffold; LLM integration planned for v1.1."* Mark 6.5/6.6 as ◐ with an honest note.

Do not claim "real AI integration" for features backed by no model.

---

## P2 — Polish & Credibility (higher effort)

### P2.2 Build a real, incremental git history
**Problem:** Only 3 commits, all dated today (`initial project scaffold` → `complete v1.0.0` → `achieve 10/10 quality`). Interviewers who check history will see a one-shot dump, not engineering craft.

**Action:** If this is a portfolio project, rewrite history into meaningful conventional-commit chunks (e.g., `feat(auth): JWT + MFA`, `feat(incidents): ticket lifecycle`, `feat(ai): triage model`, `fix(infra): remove hardcoded secrets`). Squash related changes, write real commit messages, spread dates plausibly. **Do not fake a long history** — just make the existing work tell a coherent story.

### P2.3 Add container/dependency scanning with results
Add Trivy (container) + Snyk or npm audit (dependencies) to CI. Commit a scan summary showing 0 critical/high, or document the plan to remediate any findings. Verifies scorecard 2.7 / 4.5.

### P2.4 Add release evidence
After CI passes and a deploy is done (even to staging), archive:
- Deploy logs
- Smoke test results
- Rollback test note

Verifies scorecard 8.10.

---

## Score Projection After Remediation

| Category | Current | After P0 | After P1 | After P2 |
|----------|---------|----------|----------|----------|
| 1. Engineering Quality | 8 | 9 | 9 | 10 |
| 2. Production Readiness | 7 | 8 | 9 | 10 |
| 3. Features & Functionality | 8 | 8 | 8 | 9 |
| 4. Testing & QA | 7 | 7 | 9 | 10 |
| 5. UI/UX Quality | 7 | 7 | 8 | 9 |
| 6. AI Capabilities | 8 | 8 | 9 | 10 |
| 7. Portfolio Credibility | 8 | 9 | 9 | 10 |
| 8. Release Confidence | 7 | 7 | 9 | 10 |
| **OVERALL** | **7.5** | **7.9** | **8.9** | **9.75** |

**Release gate reachable after P1/P2** (overall ≥ 9.5, all categories ≥ 9).

---

## Definition of "Done" for this remediation

- [ ] `package-lock.json` committed for api + web; AI requirements pinned
- [ ] No secrets in `docker-compose.yml` or any committed file
- [ ] `LICENSE` present (done)
- [ ] Scorecard re-filled with honest ✓/◐/?/✗ after each phase
- [ ] `npm test`, `pytest`, Playwright all green; coverage ≥ thresholds
- [ ] `tsc --noEmit` clean on api + web
- [ ] CI workflow (`ci.yml`) runs green on a feature branch
- [ ] AI chatbot story decided: real LLM integrated OR honestly documented as scaffold
- [ ] Git history coherent (conventional commits, not 3 same-day squashes)

---

**Recommended next action:** Start with P0.1 (lockfiles) and P0.2 (secrets) — they take under an hour and remove the two most embarrassing trust gaps. Then run the test suite (P1.1) to learn what's actually broken.
