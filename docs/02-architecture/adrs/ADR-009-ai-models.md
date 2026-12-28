# ADR-009: AI Models — Sentence-Transformers + Scikit-Learn

**Status:** Accepted  
**Deciders:** AI Lead, Engineering Lead  
**Date:** 2026-12-27

## 1. Context

The AI service needs text classification (category, priority, assignee) with confidence scores, using Python ML ecosystem.

## 2. Decision

Use **sentence-transformers (all-MiniLM-L6-v2)** for embeddings + **calibrated scikit-learn classifiers** (LogisticRegression, RandomForest) for category/priority/assignee prediction.

## 3. Alternatives Considered

| Option | Pros | Cons |
|--------|------|------|
| **sentence-transformers + sklearn (selected)** | Open-source, no API costs, confidence via predict_proba, calibratable | Requires training data, self-hosted inference |
| OpenAI / Anthropic API | No training, state-of-the-art | Per-request cost, data externalization, latency |
| Custom transformer training | Best accuracy for domain | GPU infrastructure, training complexity, maintenance |
| Zero-shot classification | No training needed | Slower, less accurate for domain-specific labels |

## 4. Consequences

**Positive:**
- No per-request API costs
- Confidence scores via calibrated predict_proba
- Human-in-the-loop with configurable thresholds
- Model versioning and rollback
- Data stays in-house (no PII to external APIs)

**Negative / Risks:**
- Requires labeled training data
- Self-hosted inference infrastructure
- Model accuracy depends on training data quality

## 5. Review Date

2027-06-27
