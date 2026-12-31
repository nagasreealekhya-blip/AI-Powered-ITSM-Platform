# AI Architecture — ResolveIQ

## Goals

1. Every advertised AI feature works **without an API key or internet** (deterministic local engine).
2. A real LLM (local **Ollama** or **OpenAI**) transparently upgrades answer quality when available.
3. All AI usage is observable, auditable and degrades gracefully.

## Provider abstraction

```
AiController (/ai/*)
   └─ AiService  (feature orchestration, RAG, heuristics, logging)
        ├─ LocalEngine   (always available, deterministic)
        ├─ OllamaProvider  (http://localhost:11434, default qwen3:4b)
        └─ OpenAiProvider  (chat/completions, gpt-4o-mini)
```

- `AiProvider` interface: `id`, `model`, `chat(messages, { json, temperature, timeoutMs })`.
- `AiService.remoteChat()` walks `AI_FALLBACK_CHAIN` (`local,ollama,openai`), trying each remote with a
  per-call timeout; on failure it logs and continues. Feature methods always have a local result to return.
- Ollama requests set `think:false` for qwen3-style models to avoid long hidden reasoning.
- Every call is recorded in `AiInteraction` (feature, provider, model, latency, success, tokens, truncated I/O).
- Suggestions are stored in `AiSuggestion` with confidence and optional `accepted` feedback.

## The local engine (`src/ai/local.engine.ts`)

| Capability | Technique |
|---|---|
| Classification | Weighted keyword signal map across 10 ITSM categories + confidence |
| Impact/urgency/priority | Critical/high signal lexicons → ITIL matrix |
| Duplicate detection | Tokenization + term-frequency **cosine** and **Jaccard** similarity (max of both) |
| Summarization | Extractive sentence scoring by term frequency + position |
| Knowledge retrieval | Field-weighted lexical scoring (title ×3, body ×1) with phrase bonus |
| Troubleshooting | Category runbooks (`RUNBOOKS`) + retrieved KB citations |
| Root cause | Category/term aggregation across related incidents + rule-based hypothesis |
| Insights | Counts, distributions, 14-day trend, recurring terms, rule-based recommendations |

## RAG pipeline

```
KB articles (PUBLISHED) ──► in-memory documents (title + summary + content + tags)
Question ──► tokenize ──► weighted lexical retrieval (top-K)
        ──► prompt with numbered context (LLM)  OR  extractive local answer
        ──► answer + citations [{ id, title }]
```

The current retrieval is lexical (BM25-lite) so it runs on SQLite with no extensions. The schema already
reserves vector-friendly patterns; upgrading to **pgvector + embeddings** is a documented extension point
(see `KNOWN_LIMITATIONS.md`). Citations are returned by both paths and rendered as clickable chips.

## Feature → endpoint → UI

| Feature | Endpoint | Surface |
|---|---|---|
| Triage | `POST /ai/triage` | New-Incident modal "Analyze" |
| Troubleshoot | `POST /ai/troubleshoot` | Incident Detail → AI Assistant |
| Draft reply | `POST /ai/draft-reply` | Incident AI toolkit → composer |
| Duplicates | `POST /ai/duplicates` | Incident AI toolkit |
| Root cause | `POST /ai/root-cause` | Incident AI toolkit / Problems |
| Knowledge chat | `POST /ai/knowledge-chat` | Knowledge page assistant |
| Copilot | `POST /ai/copilot` | Global floating drawer |
| Insights | `POST /ai/insights` | Dashboard AI panel |
| KB generation | `POST /ai/generate-kb` | Knowledge editor |

## Prompt management

Default prompts live in code; the `AiPromptTemplate` model + `/resources/ai-prompts` admin UI allow
versioned overrides (key + version + active flag). Structured outputs are parsed defensively — invalid
JSON from a model falls back to the local engine rather than failing the request.

## Evaluation

`scripts/smoke-test.mjs` asserts the AI endpoints return the required shapes and sensible categories.
A golden-set evaluation harness (classification accuracy, duplicate precision/recall, retrieval Recall@K)
is the recommended next step for model changes; store runs alongside `AiInteraction` data.
