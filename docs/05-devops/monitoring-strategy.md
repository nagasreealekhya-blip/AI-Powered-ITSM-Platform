# Monitoring Strategy — Enterprise AI-Powered ITSM Platform

## 1. Observability Pillars

| Pillar | Tool | Purpose |
|--------|------|---------|
| Metrics | Prometheus + Grafana | Numerical data over time (rate, duration, count) |
| Logs | Loki + structured JSON | Discrete events, searchable, correlated |
| Tracing | Jaeger (OpenTelemetry) | Request flow across services |
| Alerts | Prometheus Alertmanager | Notify on anomalies/threshold breaches |
| Errors | Sentry | Unhandled exceptions, frontend + backend |

## 2. Metrics (Prometheus)

### 2.1 Platform (backend)
| Metric | Type | Labels | Alert Threshold |
|--------|------|--------|-----------------|
| http_requests_total | Counter | method, endpoint, status, tenant | — |
| http_request_duration_seconds | Histogram | method, endpoint | p95 > 500ms |
| http_requests_failed_total | Counter | endpoint, status_code | 5xx rate > 1% |
| db_connections_active | Gauge | pool | > 80% of max |
| db_query_duration_seconds | Histogram | query | p95 > 200ms |
| tickets_created_total | Counter | tenant, priority, source | — |
| tickets_resolved_total | Counter | tenant, priority | — |
| ai_inference_duration_seconds | Histogram | model, version | p95 > 3s |
| ai_predictions_total | Counter | model, version, outcome | — |
| ai_confidence_below_threshold_total | Counter | model | spike in low-confidence |
| queue_jobs_total | Counter | queue, status | failed > 5% |
| queue_job_duration_seconds | Histogram | queue, job | p95 > 10s |

### 2.2 Frontend
| Metric | Type | Target |
|--------|------|--------|
| web_vitals_cls | Gauge | < 0.1 |
| web_vitals_lcp | Gauge | < 2.5s |
| web_vitals_fid | Gauge | < 100ms |
| js_errors_total | Counter | 0 unexpected |

### 2.3 AI Service
| Metric | Type | Target |
|--------|------|--------|
| model_accuracy_gauge | Gauge | ≥ 0.85 |
| model_drift_score | Gauge | < 0.05 drift |
| inference_errors_total | Counter | 0 |

## 3. Logs (Loki)

All services emit **structured JSON logs** with these fields:
```json
{
  "timestamp": "2026-12-27T10:00:00.000Z",
  "level": "info",
  "service": "api",
  "correlationId": "uuid",
  "requestId": "uuid",
  "userId": "uuid|null",
  "tenantId": "uuid|null",
  "action": "ticket.create",
  "message": "Ticket created",
  "durationMs": 145,
  "ipAddress": "10.0.0.1",
  "userAgent": "..."
}
```

**PII masking:** email, phone, names masked before logging. `audit_logs` table is source of truth for who did what (not log grepping).

Log retention: 30 days hot, 1 year cold archive.

## 4. Distributed Tracing (Jaeger / OpenTelemetry)

Trace context propagated via `traceparent` header across:
- Frontend → API Gateway → NestJS API → AI Service → Database
- RabbitMQ producers/consumers (message trace ID)

Each trace spans: HTTP requests, DB queries, AI inference, queue jobs.

## 5. Alerts (Alertmanager)

| Alert | Condition | Severity | Route |
|-------|-----------|----------|-------|
| API High Error Rate | 5xx > 1% over 5 min | Critical | On-call (PagerDuty/Slack) |
| API High Latency | p95 > 500ms over 10 min | Warning | Slack #ops |
| AI Service Down | /ai/health fails 2× | Critical | On-call + AI lead |
| DB Connection Pool Exhaustion | > 85% for 5 min | Critical | On-call |
| SLA Breach Spike | breaches/min > baseline×2 | Warning | Service desk manager |
| Ticket Volume Anomaly | +50% vs baseline | Warning | Service desk manager |
| Disk Usage > 85% | Any node | Warning | DevOps |
| Memory Usage > 90% | Any container | Warning | DevOps |
| Failed Login Spike | > 100/min | Warning | Security channel |
| Certificate Expiry | < 14 days | Critical | DevOps |

**Routing:** Critical → PagerDuty + Slack #ops-critical; Warning → Slack #ops.

## 6. Health Endpoints

| Endpoint | Purpose | Returns |
|----------|---------|---------|
| `GET /health/live` | Liveness (can restart) | 200 `{ status: "ok" }` |
| `GET /health/ready` | Readiness (can serve) | 200 with dependency checks (DB, Redis, RabbitMQ) |
| `GET /health` | Full health | 200 all deps; 503 if any dep down |

K8s liveness/readiness probes use these. Load balancer uses `/health`.

## 7. Dashboards (Grafana)

| Dashboard | Panels | Audience |
|-----------|--------|----------|
| Platform Overview | Request rate, error rate, latency, uptime | Executives, Ops |
| Incident Management | Tickets by status/priority, MTTR, SLA compliance | Service desk manager |
| Agent Performance | Resolved, avg time, reopen rate per agent | Team leads |
| AI Performance | Inference latency, accuracy, confidence distribution, drift | AI lead, DevOps |
| SLA | Breach count, breach rate, escalations | Service desk |
| Infrastructure | CPU, memory, disk, network, pod count | DevOps |
| Security | Failed logins, 401/403 rate, auth anomalies | Security |

## 8. Synthetic Monitoring

- Playwright scripts run every 5 min against staging + production:
  - Login as technician
  - Create ticket
  - View ticket list
  - Chatbot conversation
- Failures → alert Critical

## 9. Incident Response

| Severity | Response Time | Resolution Target | Communication |
|----------|---------------|-------------------|---------------|
| P1 (Platform down, security breach) | < 15 min | < 4 hours | Status page + stakeholder email |
| P2 (Core feature broken) | < 1 hour | < 24 hours | Slack #ops |
| P3 (Degraded) | < 4 hours | < 1 week | Sprint backlog |

Every P1/P2 requires a postmortem within 48 hours, stored in `docs/08-audit/postmortems/`.

## 10. Uptime SLA

- **Target:** 99.9% monthly availability
- **Measurement:** Synthetic + real-user monitoring, excluding scheduled maintenance
- **Reported:** Monthly uptime report to stakeholders

---

**SRE Lead:** ___________________  **Date:** __________
