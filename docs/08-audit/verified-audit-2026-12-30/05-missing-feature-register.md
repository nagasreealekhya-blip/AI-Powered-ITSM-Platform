# 05 — Missing Feature Register

Features absent or only scaffolded relative to README/roadmap/Phase 3 target. "Missing" means not
found in tracked source; "scaffold" means files exist but behavior is placeholder/unverified.

## ITSM domain modules

| ID | Feature | Status | Evidence / Gap | Priority |
|---|---|---|---|---|
| MISS-01 | Asset management / inventory | Missing | No `assets` module/entity/migration; roadmap Phase 3 lists it | P1 |
| MISS-02 | CMDB / configuration items & relationships | Missing | No CMDB tables/services; `database-design` mentions concepts only | P1 |
| MISS-03 | Release management | Missing | No module/migration; README doesn't list but roadmap does | P2 |
| MISS-04 | Vendor management | Missing | No module/migration/API | P2 |
| MISS-05 | Major incident management | Missing | No major-incident workflow/declaration/bridge; only generic tickets | P2 |
| MISS-06 | Email-to-ticket ingestion | Missing | No inbound mail worker/endpoint; SMTP only outbound in notifications service | P2 |
| MISS-07 | Employee self-service portal | Partial | Requester pages exist in web app; cannot function until auth fixed | P1 |
| MISS-08 | Service catalog approvals/fulfillment workflows | Partial | Module/entities present, but E2E not verified; auth/tenant broken | P1 |
| MISS-09 | SLA breach prediction (proactive) | Missing | SLA policies/breach detection exist; no prediction model/timer job verification | P2 |
| MISS-10 | Change risk assessment / CAB approvals / rollback plans | Partial | `changes` module/change_approvals exists; risk scoring/CAB/rollback workflow unverified | P2 |
| MISS-11 | CMDB-driven impact mapping for incidents/changes | Missing | No linkage beyond `related_problem_id`/`related_change_id` | P2 |
| MISS-12 | Problem RCA / known-error conversion full workflow | Partial | Module present; auth/tenant gap blocks E2E verification | P2 |

## AI / RAG (Phase 4)

| ID | Feature | Status | Gap |
|---|---|---|---|
| MISS-13 | Semantic knowledge-base search | Missing | No embeddings index/vector store; chatbot uses plain HTTP KB list query |
| MISS-14 | Retrieval-Augmented Generation (RAG) | Missing | `chatbot.py` concatenates raw KB summaries into a prompt; no retrieval pipeline, citations, or grounding checks |
| MISS-15 | Real model provider abstraction + local model support | Partial | OpenAI-compatible HTTP client exists (`llm_service.py`), disabled by default and no key; no provider interface/local model config beyond `LLM_BASE_URL` |
| MISS-16 | Structured model outputs / validation | Missing | Prompt asks for text sections, parsed by string splitting; no JSON schema/Pydantic validation |
| MISS-17 | Prompt-injection defenses | Missing | Ticket text/KB text interpolated directly into prompts; no sanitization/instruction separation |
| MISS-18 | AI evaluation artifacts / versioned datasets | Missing | `evaluation_service.py` exists; `apps/ai/data/eval` empty; no committed metrics meeting targets |
| MISS-19 | AI cost & latency monitoring | Missing | No token/cost accounting; Prometheus has triage counters only |
| MISS-20 | Incident clustering / duplicate detection | Missing | No endpoint/service |
| MISS-21 | Root-cause analysis assistance | Missing | No AI RCA endpoint/service |
| MISS-22 | Incident trend forecasting | Missing | No forecasting code (prediction endpoint may be stub — verify) |
| MISS-23 | AI feedback dashboard | Missing | No AI feedback capture/eval dashboard UI/API |
| MISS-24 | Human approval workflow persisted for consequential AI actions | Partial | `requiresConfirmation` flag returned; no persisted approval queue/audit enforcement |
| MISS-25 | Real-data training pipeline / drift / bias audits | Missing | CHANGELOG claims `real_data_training.py`, `drift_detection.py`, `bias_audit.py`; files do not exist; `training_service.py` uses synthetic data only |

## Security & reliability capabilities

| ID | Feature | Status | Gap |
|---|---|---|---|
| MISS-26 | PostgreSQL RLS policies + tenant context | Missing | DEF-004 |
| MISS-27 | Refresh-token rotation correctness / revocation per session | Partial/broken | DEF-012 |
| MISS-28 | Redis-backed MFA/reset/verification tokens | Missing | In-memory Maps (DEF-012) |
| MISS-29 | Real file malware scanning + MIME/magic validation | Missing | Stub scanner (DEF-015) |
| MISS-30 | Rate-limit enforcement | Missing in practice | Guard not applied (DEF-014) |
| MISS-31 | CSRF protection for cookie auth | Missing | DEF-024 |
| MISS-32 | Transactional outbox + idempotent consumers | Missing | Fire-and-forget events (DEF-022) |
| MISS-33 | Backup/restore automation and tested DR | Missing | No scripts/tests/artifacts |
| MISS-34 | Audit log redaction of secrets | Missing | Full bodies stored (DEF-023) |
| MISS-35 | API request correlation IDs end-to-end? | Partial | Logging interceptor generates correlation id for logs; not propagated to AI/events/audit metadata verified |
| MISS-36 | Scheduler for synthetic heartbeat | Missing | Script exists, not scheduled |
| MISS-37 | Loki log ingestion pipeline (promtail/Alloy) | Missing | Loki container only |
| MISS-38 | Global search in UI / saved views / real-time notifications | Unknown/partial | Not verified in audit; UI pages exist; treat as unverified |
| MISS-39 | Offline/error/empty states across UI | Partial | Some components exist; not systematically verified |
| MISS-40 | Load/stress/chaos/backup/failure-injection test suites | Missing | Only k6 script; report unsupported |
| MISS-41 | API contract tests | Missing | No OpenAPI-based contract test suite |
| MISS-42 | Mutation testing | Missing | None |
| MISS-43 | Container/K8s manifest validation in CI | Missing | No kubeconform/kustomize validation |

## Documentation/assurance gaps

| ID | Feature | Gap |
|---|---|---|
| MISS-44 | Versioned releases / changelog accuracy | CHANGELOG contains nonexistent files/features; single 1.0.0 tag content overclaims |
| MISS-45 | Threat model | No threat model document found (security architecture only) |
| MISS-46 | Independent evidence archive | No CI artifacts, deploy logs, rollback evidence, scan reports tied to commits |
