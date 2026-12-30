# AI Implementation Assessment (read-only audit)

## Overall

The AI subsystem has the strongest implementation of the three services (real model training/prediction with confidence scores and human-in-the-loop), but the **LLM-powered chatbot and KB generation are placeholders** when no LLM API key is configured. `audit-report.md` falsely claims "Real AI integration (not mock)".

## What is genuinely implemented

| Capability | Implementation | Status |
|------------|----------------|--------|
| Auto-categorization | `apps/ai/app/models/triage_model.py` — sentence-transformers embeddings + calibrated `LogisticRegression` | Real model |
| Auto-prioritization | Same model — `predict_proba` confidence | Real model |
| Smart assignment | Same model — `RandomForest` + `predict_proba` | Real model |
| Confidence scores | Every prediction returns 0–1 confidence | Real |
| Human-in-the-loop | `requiresConfirmation = true` when confidence < threshold (0.7) | Implemented |
| Offline evaluation | `apps/ai/app/services/evaluation_service.py` — accuracy, precision, recall, F1, Brier score | Harness present; targets not published as results |
| Model registry | `model_registry.py` — per-tenant model isolation | Implemented |
| Training service | `training_service.py` — seeds data and trains per tenant | Implemented |
| Circuit breaker | `apps/api/src/modules/ai-client/ai-client.service.ts` — fallback when AI service down | Implemented |
| AI fallback | Empty suggestions + `requiresConfirmation: true` when model untrained | Implemented |

## What is NOT genuinely implemented (placeholder)

### LLM chatbot (`AI_ENABLE_LLM`)

- `apps/ai/app/services/llm_service.py`: `LLMConfig.is_available` returns `enabled && bool(api_key)`. Default `enabled = false` (`AI_ENABLE_LLM` defaults to `"false"` in `from_env`).
- `apps/ai/app/api/v1/endpoints/chatbot.py`: calls LLM; if unavailable, falls back to keyword/rule-based reply from KB search.
- `apps/ai/app/main.py`: `AI_ENABLE_LLM` is **not** read here; training runs regardless.
- `.env.example`: sets `AI_ENABLE_LLM=true`, but no `LLM_API_KEY` / `OPENAI_API_KEY` is configured, so `is_available` is `false` → rule-based fallback.
- `docker-compose.yml`: sets `AI_ENABLE_LLM: "true"` for both API and AI service, but no provider API key is configured.

**Verdict:** The chatbot is rule-based (KB keyword matching + escalation triggers) unless an operator configures an LLM API key. It must not be marketed as "real AI integration" without an actual key and end-to-end test.

### AI-assisted KB generation

- Referenced in `docs/02-architecture/ai-architecture.md` and `kb_articles.ai_generated` flag.
- `apps/ai/app/api/v1/endpoints/kb_generation.py` exists (not read in full during this audit).
- No clear end-to-end wire-up from a resolved ticket to a generated draft; `ai_generated` flag is present but generation path not verified.

### Evaluation targets

- Evaluation harness computes Brier score but **no published results** showing Brier < 0.2 or accuracy ≥ 85%.

## Required (W3 — Genuine AI and RAG)

1. Decide the LLM story: either integrate a real LLM provider behind `LLMService` with an API key and test it, OR honestly document the chatbot as rule-based scaffold in README/scorecard.
2. Model-provider abstraction (OpenAI-compatible client already exists; good start).
3. Structured model outputs (JSON schema / constrained decoding) for triage.
4. Confidence thresholds configurable per tenant.
5. Human approval for consequential actions (already partially present via `requiresConfirmation`).
6. Prompt-injection defenses for chatbot input.
7. Tenant-isolated retrieval (RAG) for KB search.
8. AI cost and latency monitoring.
9. Versioned evaluation datasets with published benchmark results (accuracy, precision, recall, F1, Brier).
10. Hallucination testing for KB generation.

## Acceptance criteria

- [ ] LLM integration decision documented (real provider integrated with test, OR honestly documented as rule-based).
- [ ] If LLM used: end-to-end chatbot test against real provider (or mocked provider with contract tests).
- [ ] Evaluation results published with metrics (accuracy, precision, recall, F1, Brier < 0.2 target).
- [ ] Tenant-isolated model training/prediction verified across two tenants.
- [ ] `AI_ENABLE_LLM` default consistent across `.env.example`, `docker-compose.yml`, and `llm_service.py` (currently inconsistent: compose=true, env.example=true, code default=false).
