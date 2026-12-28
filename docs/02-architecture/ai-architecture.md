# AI Architecture — Enterprise AI-Powered ITSM Platform

## 1. AI Vision

Embed measurable, trustworthy AI across the ITSM lifecycle:
- **Triage:** Auto-categorize, prioritize, and suggest assignee for every ticket
- **Support:** AI chatbot for first-line end-user support (deflection)
- **Knowledge:** AI-assisted KB article generation from resolved tickets
- **Prediction:** Forecast incident volume and SLA breach risk
- **Detection:** Anomaly detection on ticket volume spikes

AI is **decision support, not decision maker**: every AI prediction carries a confidence score, and low-confidence results require human confirmation (human-in-the-loop).

## 2. AI Service Isolation

The AI runs in a **separate FastAPI microservice** (`apps/ai/`):
- Python ML ecosystem (scikit-learn, sentence-transformers, transformers)
- Isolated from core API load
- Independently scalable
- Easy to swap models without touching NestJS API

Communication:
- **Sync (REST):** triage, chatbot, generate-KB — called from API client with timeout + fallback
- **Async (RabbitMQ):** prediction, anomaly detection, batch evaluation

## 3. AI Capabilities & Models

| Capability | Model Approach | Input | Output | Confidence | Human-in-the-loop |
|------------|---------------|-------|--------|------------|-------------------|
| Auto-categorization | sentence-transformers + sklearn classifier (or zero-shot) | title + description | categoryId + confidence | 0–1 | Required if < 0.7 |
| Auto-prioritization | sklearn (logistic regression / xgboost) | text + historical priority | priorityId + confidence | 0–1 | Required if < 0.7 |
| Smart assignment | sklearn + agent workload/features | text + assignee history + workload | assigneeId + confidence | 0–1 | Required if < 0.7 |
| Sentiment analysis | transformer (distilbert) | ticket/comment text | positive/neutral/negative + score | 0–1 | Informational only |
| Chatbot | retrieval-augmented (KB + LLM) | user message | reply + escalate flag | n/a | Escalate to ticket if unsure |
| Incident prediction | time-series / sklearn | historical ticket volume | probability + risk categories | 0–1 | Dashboard alert only |
| Anomaly detection | statistical (z-score / isolation forest) | ticket volume per category | anomaly flag + severity | 0–1 | Alert to manager |
| KB article generation | LLM (template + extractive) | resolved ticket notes | draft article + confidence | 0–1 | Agent review before publish |

## 4. Data Flow: Triage

```
Ticket created (NestJS)
   └─→ Publish TicketCreated to RabbitMQ
   └─→ OR sync call to FastAPI /ai/triage (3s timeout)

FastAPI AI Service:
   1. Load ticket text + tenant-specific category labels
   2. Embed text (sentence-transformers)
   3. Run category/priority/assignee models
   4. Return {categoryId, priorityId, assigneeId, confidence, modelVersion}

NestJS AI Client:
   - On success: store ai_suggestions in ticket, return to frontend
   - On timeout/error: return manual triage UI, log error, emit alert
   - Circuit breaker: if AI fails 5× in 1 min, disable auto-suggestions for 5 min
```

## 5. Confidence & Thresholds

| Model | Auto-accept threshold | Below threshold → action |
|-------|----------------------|--------------------------|
| Categorization | 0.70 | Show as suggestion, require confirmation |
| Prioritization | 0.70 | Show as suggestion, require confirmation |
| Assignment | 0.70 | Show as suggestion, require confirmation |
| Sentiment | n/a | Informational (flag negative) |
| KB generation | 0.80 | Draft only, agent must review/publish |

Thresholds are configurable per tenant in `sla_policies`-style `ai_settings` JSONB. Stored per model version for audit.

## 6. AI Evaluation Framework (Measurable Accuracy)

### 6.1 Offline Evaluation (every model change)

Run `/api/v1/ai/evaluate` against a labeled holdout dataset:

```
Metrics logged per model version:
- Accuracy, Precision, Recall, F1 (per class + macro)
- Confusion matrix (categories × predictions)
- Calibration: Brier score, reliability curve
- Confidence distribution (histogram)
- False positive / false negative examples (for review)
```

Stored in `ai_model_versions` table:
```sql
CREATE TABLE ai_model_versions (
    id UUID PRIMARY KEY,
    model_name VARCHAR(100),          -- 'triage', 'priority', 'assignment'
    version VARCHAR(50),              -- 'v1.2'
    accuracy FLOAT,
    precision FLOAT,
    recall FLOAT,
    f1_score FLOAT,
    brier_score FLOAT,
    dataset_size INT,
    evaluated_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT FALSE,
    notes TEXT
);
```

### 6.2 Online Evaluation (continuous)

- Track prediction vs actual (when agent confirms/changes AI suggestion)
- Compute live accuracy per model per week
- Drift detection: if accuracy drops > 5% vs baseline → alert, trigger retraining review

### 6.3 Evaluation Gate (10/10 Requirement)

No AI model deploys to production unless:
- Accuracy ≥ 85% on holdout set
- Brier score < 0.2
- No demographic bias > 5% disparity (if PII available)
- Human review of 20 sample predictions passes

## 7. AI Fallback & Resilience

| Scenario | Fallback Behavior |
|----------|-------------------|
| AI service down | Manual triage UI; ticket created normally; alert fired |
| AI timeout (>3s) | Return manual triage; log slow call |
| Low confidence (<0.7) | Show suggestions as "needs confirmation"; no auto-assign |
| Invalid/garbage input | Return "unable to classify"; default to P3/Uncategorized |
| Chatbot cannot answer | Offer to create ticket; attach transcript |

## 8. Data Privacy & AI

- No PII sent to public LLM APIs unless tenant consents (feature flag)
- KB generation uses internal/extractive approach by default; optional LLM toggle
- All AI inputs/outputs logged for audit (without full PII where possible)
- Models trained only on tenant's own data (no cross-tenant leakage)

## 9. Model Deployment & Versioning

- Models versioned (`triage-v1.0`, `triage-v1.1`, ...)
- One active version per model at a time
- Rollback: deactivate version, reactivate previous
- A/B testing supported v2 (shadow mode: run new model, compare, don't act)

## 10. Success Metrics (AI)

| Metric | Target |
|--------|--------|
| Triage categorization accuracy | ≥ 90% |
| Priority prediction accuracy | ≥ 85% |
| Assignment suggestion acceptance rate | ≥ 70% |
| Chatbot deflection rate (common issues) | ≥ 60% |
| Chatbot first response < 2s | ≥ 95% of cases |
| SLA breach prediction accuracy | ≥ 85% |
| AI evaluation run frequency | Weekly + per model change |

---

**AI Lead:** ___________________  **Date:** __________
