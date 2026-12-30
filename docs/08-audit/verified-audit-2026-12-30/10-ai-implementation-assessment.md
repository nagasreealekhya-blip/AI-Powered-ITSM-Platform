# 10 — AI Implementation Assessment

Scope: `apps/ai` (FastAPI service), plus NestJS `ai-client` and README/CHANGELOG claims.

## 1. What actually exists

| Component | File(s) | Reality |
|---|---|---|
| App entry / lifespan | `app/main.py` | FastAPI app, metrics middleware, `/health` (returns tenant list & model readiness), startup hook trains synthetic models when `AI_TRAIN_ON_STARTUP=true` (default true), public `POST /api/v1/ai/train` and `GET /api/v1/ai/evaluate` |
| Triage endpoint | `app/api/v1/endpoints/triage.py` | Accepts `text`, `tenantId`, returns category/priority/confidence/`fallback`/`requiresConfirmation`; relies on model registry |
| Chatbot | `app/api/v1/endpoints/chatbot.py` | Accepts `message`, `tenantId`; `_search_kb()` calls NestJS `GET /api/v1/kb/articles?tenantId=...&search=...` over HTTP unauthenticated; concatenates KB summaries into prompt; keyword fallback if no LLM |
| KB generation | `app/api/v1/endpoints/kb_generation.py` | Uses LLM service; returns `None`/empty/fallback when LLM unavailable; Pydantic `max_items` deprecation warning |
| Prediction / anomaly | `app/api/v1/endpoints/prediction.py`, `anomaly.py` | Present; not exercised in this audit; inspect/verify before claiming |
| Triage model | `app/models/triage_model.py` | sentence-transformers embeddings + calibrated sklearn classifiers; `_evaluate` appears to call `brier_score_loss` on multiclass labels incorrectly (must be verified/fixed) |
| LLM service | `app/services/llm_service.py` | Real OpenAI-compatible HTTP client (chat completions) but `is_available` requires `AI_ENABLE_LLM=true` AND `LLM_API_KEY`/`OPENAI_API_KEY`; default `AI_ENABLE_LLM=false`; compose sets `true` without any key |
| KB generation service | `app/services/kb_generation_service.py` | LLM prompt → structured text parsed by string splitting; no schema validation, no RAG retrieval |
| Model registry | `app/services/model_registry.py` | `get_or_train(tenant_id)` named as train-on-demand but only loads saved model; unknown tenants get untrained default → `fallback=true` |
| Training service | `app/services/training_service.py` | Generates **synthetic** tickets; `TENANTS = ["tenant-1", "tenant-2"]`; no database connection to pull real historical tickets; called at startup |
| Evaluation service | `app/services/evaluation_service.py` | Exists; no persisted result artifacts; `apps/ai/data/eval/` is empty |
| Tests | `tests/` 6 files (417 lines) | Could not collect locally: missing `sentence_transformers`/`sklearn`/`numpy` in global Python 3.15; no venv/container available (Docker daemon stopped) |

## 2. Verified gaps vs. claims

| Claim (source) | Verified reality |
|---|---|
| "Real data training pipeline" (`CHANGELOG.md`) | Synthetic generator only; no DB integration; `real_data_training.py` absent |
| "Drift detection" / "Bias audit" (`CHANGELOG.md`) | `drift_detection.py` / `bias_audit.py` do not exist in `apps/ai` |
| Production LLM/RAG chatbot | No vector store, no embeddings index, no semantic retrieval; chatbot does plain HTTP KB text query; LLM disabled by default and unkeyed in compose; keyword/template fallback |
| "10/10 testing & coverage" (`CHANGELOG.md`) | AI tests unverified locally; no coverage/artifacts committed |
| "GDPR/SOC2-ready AI" / privacy | Tenant handled via client-supplied `tenantId`; no auth; no PII redaction in prompts; no data-retention controls |
| Evaluation metrics | No committed evaluation report in repo; endpoint exists but no evidence of run |
| Human-in-the-loop | `requiresConfirmation` boolean returned; no persisted approval queue or audit trail enforcement |

## 3. Security issues (see DEF-009, DEF-016)

- No authentication on any AI endpoint; admin train/evaluate public.
- CORS `allow_origins=["*"]` with `allow_credentials=True`.
- Caller-controlled `tenantId` for triage/chatbot/training; no validation against tenant registry.
- `/health` returns training status including tenant identifiers.
- Chatbot prompt concatenates untrusted ticket/KB text with no injection defense; outputs not
  schema-validated; KB search returns raw content that could include stored XSS/prompt payloads.
- Startup auto-training can be triggered by restarts (resource spike) and is not audited.
- No request size limits documented on AI endpoints (verify FastAPI defaults/pydantic bounds).

## 4. Quality/operational gaps

- No model versioning metadata per prediction result returned to clients (only confidence/fallback).
- No drift/bias monitoring, no feedback loop, no cost/latency metrics (prometheus has basic
  counters only), no token accounting.
- Evaluation lacks a versioned dataset and thresholds; Brier usage suspicious for multiclass.
- No graceful provider timeout/circuit-breaker verification; fallback path is silent to callers
  (`fallback=true` flag exists but UI/doc behavior unverified).
- Testing relies on real ML libs unavailable in this environment; needs pinned requirements
  installed in CI/container.

## 5. Recommended remediation

1. **Immediate (W0/W1):** authenticate AI service (shared service token/HMAC/mTLS from NestJS; no
   public admin), restrict CORS, derive tenant from verified service token or signed headers, add
   rate/size limits, disable auto-train in production (`AI_TRAIN_ON_STARTUP=false`), protect
   `/train` and `/evaluate`.
2. **Truth-in-docs (W0):** rewrite README/CHANGELOG AI claims to match implemented features
   (rule-based fallback + optional OpenAI-compatible LLM), remove nonexistent file claims.
3. **Provider abstraction (W5):** formal interface (OpenAI-compatible, local/Ollama, Azure OpenAI),
   config validation, timeouts/retries/circuit breaker, structured JSON outputs validated with
   Pydantic, prompt templates with injection guards, deterministic fallback documented.
4. **Training & models (W5):** real tenant-scoped training data extraction from PostgreSQL (with
   RLS/tenant context), reproducible pipeline, model registry with versions/metrics, fix Brier
   computation (per-class/one-vs-rest or multiclass Brier), decide calibration approach, persist
   models outside container images.
5. **RAG / KB (W5+):** embedding index/vector store (e.g., pgvector) built from tenant-scoped KB,
   semantic retrieval with citations, grounding checks; chatbot answers only from retrieved
   tenant KB; evaluation dataset for retrieval and answer quality.
6. **Evaluation & monitoring:** committed eval dataset + artifact report (accuracy/F1/precision/
   recall/Brier/latency/cost) with thresholds; feedback capture API/UI; drift and bias audits if
   claimed; ensure `apps/ai/data/eval` holds real results or remove claim.
7. **Testing:** make pytest runnable in CI container/venv (`requirements.txt` pinned, include
   `sentence_transformers` or lazy-load model for tests), add endpoint auth/tenant/injection tests,
   fix `max_items` deprecation.

## 6. Acceptance criteria & evidence

- AI endpoints reject unauthenticated/unauthorized calls (except liveness), admin endpoints
  protected, CORS allowlist verified.
- TenantId never trusted from request body without verification; cross-tenant chatbot/triage
  returns no foreign data.
- For a seeded real tenant, triage uses a model trained on real historical tickets (or explicitly
  documented heuristic fallback with accurate docs/UI disclosure).
- Committed evaluation report with real metrics and dataset hash; reproducible via one command.
- `pytest` passing in CI with coverage artifact; prompt-injection and structured-output failure
  tests included.
- README/CHANGELOG no longer claim nonexistent modules; feature flags documented.

## 7. Score for AI dimension: 2 / 10

Reasonable skeleton (FastAPI, Pydantic models, model classes, optional LLM client) and clear
aspiration, but the advertised capabilities (real-data training, RAG, evaluation evidence,
secure multi-tenant AI) are absent or unverified, and the service is currently an unauthenticated
public compute surface.
