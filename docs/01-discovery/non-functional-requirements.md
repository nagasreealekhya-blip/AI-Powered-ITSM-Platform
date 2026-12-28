# Non-Functional Requirements — Enterprise AI-Powered ITSM Platform

NFR ID format: `NFR-<category>-<NN>`. Categories: PERF (Performance), REL (Reliability), SEC (Security), SCAL (Scalability), USE (Usability/Accessibility), OPS (Observability/Operations), INT (Interoperability), DATA (Data).

## 1. Performance (PERF)

| ID | Requirement | Target | Measurement |
|----|-------------|--------|-------------|
| PERF-01 | Page load time (initial) | < 2 s (95th percentile) | Browser navigation timing |
| PERF-02 | API response (read) | < 200 ms (p95) | Server-side timing |
| PERF-03 | API response (write) | < 500 ms (p95) | Server-side timing |
| PERF-04 | Ticket list load (10k tickets) | < 1 s | DB query + API + frontend render |
| PERF-05 | AI triage suggestion | < 3 s (p95) | AI service inference time |
| PERF-06 | Chatbot first response | < 2 s (p95) | Including model inference |
| PERF-07 | Concurrent users | 500+ sustained | Load test |
| PERF-08 | Throughput | 1000 req/s (p95 < 500ms) | API load test |

## 2. Reliability (REL)

| ID | Requirement | Target | Measurement |
|----|-------------|--------|-------------|
| REL-01 | Platform availability | 99.9% (monthly) | Uptime monitoring |
| REL-02 | Mean time to recovery (platform) | < 5 min | Incident postmortems |
| REL-03 | API error rate | < 1% (5xx) | Error tracking |
| REL-04 | Database backup | Daily + point-in-time recovery | Backup verification |
| REL-05 | RTO (recovery time objective) | < 4 h | Disaster recovery drill |
| REL-06 | RPO (recovery point objective) | < 1 h | Backup frequency |
| REL-07 | AI service fallback | Graceful degradation | Circuit breaker; if AI down, manual triage still works |

## 3. Security (SEC)

| ID | Requirement | Target | Standard |
|----|-------------|--------|----------|
| SEC-01 | TLS everywhere | TLS 1.2+, HSTS | SSL Labs A+ |
| SEC-02 | Password storage | bcrypt/argon2, salted | OWASP ASVS |
| SEC-03 | JWT signing | RS256, short-lived access (15 min), refresh (7 days) | OWASP |
| SEC-04 | Rate limiting | Per-IP + per-user, 429 on exceed | OWASP |
| SEC-05 | Input validation | All inputs validated/sanitized | OWASP Top 10 |
| SEC-06 | SQL injection prevention | Parameterized queries / ORM | OWASP |
| SEC-07 | XSS prevention | Output encoding, CSP headers | OWASP |
| SEC-08 | CSRF protection | SameSite cookies, CSRF tokens | OWASP |
| SEC-09 | Security headers | CSP, HSTS, X-Frame-Options, X-Content-Type-Options | OWASP |
| SEC-10 | Dependency scanning | No critical/vulnerable deps | Snyk/Dependabot |
| SEC-11 | Secret management | No secrets in code; env vars / vault | OWASP |
| SEC-12 | Audit logging | All state changes logged immutably | ISO27001 A.12 |
| SEC-13 | Data encryption | At rest (AES-256) + in transit (TLS) | OWASP |
| SEC-14 | MFA | TOTP for admin/manager | NIST SP 800-63B |
| SEC-15 | Penetration test | Annual / pre-release | OWASP Testing Guide |

## 4. Scalability (SCAL)

| ID | Requirement | Target |
|----|-------------|--------|
| SCAL-01 | Horizontal scaling | Stateless backend services behind load balancer |
| SCAL-02 | Database read replicas | At least 1 read replica for analytics |
| SCAL-03 | Tenant capacity | 100+ tenants, 10k+ tickets/tenant |
| SCAL-04 | Auto-scaling | CPU/memory-based pod autoscaling (K8s) |
| SCAL-05 | Message queue | Async processing for notifications, AI, reports |

## 5. Usability & Accessibility (USE)

| ID | Requirement | Target |
|----|-------------|--------|
| USE-01 | Responsive design | Works on 320px–4K screens |
| USE-02 | Accessibility | WCAG 2.1 AA (contrast, keyboard, ARIA, screen reader) |
| USE-03 | Language | English (i18n-ready structure) |
| USE-04 | Error messages | User-friendly, actionable, no stack traces to end user |
| USE-05 | Load states | Skeletons/spinners for async actions |

## 6. Observability & Operations (OPS)

| ID | Requirement | Target |
|----|-------------|--------|
| OPS-01 | Health endpoints | `/health`, `/health/ready`, `/health/live` |
| OPS-02 | Structured logging | JSON logs, correlation IDs, request IDs |
| OPS-03 | Metrics | Prometheus counters/histograms (HTTP duration, queue length, AI inference) |
| OPS-04 | Tracing | Distributed trace ID across services (OpenTelemetry) |
| OPS-05 | Alerting | Alert on 5xx > 1%, response time > p95 threshold, AI service down |
| OPS-06 | Log retention | 30 days hot, 1 year cold/archive |
| OPS-07 | Docker | Multi-stage builds, non-root user, minimal base image |

## 7. Interoperability (INT)

| ID | Requirement | Target |
|----|-------------|--------|
| INT-01 | REST API | OpenAPI 3.0 spec, versioned |
| INT-02 | Webhooks | Outbound webhooks for ticket events |
| INT-03 | SSO | SAML 2.0 / OIDC |
| INT-04 | Email | SMTP + inbound email-to-ticket (optional v1) |

## 8. Data (DATA)

| ID | Requirement | Target |
|----|-------------|--------|
| DATA-01 | Database | PostgreSQL 15+ |
| DATA-02 | Caching | Redis for sessions, rate-limit counters, AI cache |
| DATA-03 | Search | Elasticsearch or PostgreSQL full-text for KB/ticket search |
| DATA-04 | Migrations | Versioned schema migrations, rollback-capable |
| DATA-05 | PII handling | Mask PII in logs; encrypt sensitive fields; GDPR right-to-erasure |

---

## Acceptance Threshold Summary (for 10/10)

| Metric | Minimum Threshold | Target for 10/10 |
|--------|-------------------|------------------|
| Test coverage (backend) | 70% | ≥ 85% |
| Test coverage (frontend) | 60% | ≥ 80% |
| E2E critical paths | All P0 requirements | 100% of P0 + P1 |
| Load test (sustained) | 200 concurrent | 500+ concurrent |
| Security scan findings | 0 critical/high | 0 critical/high/medium |
| Accessibility (axe-core) | 0 violations | 0 violations |
| AI triage accuracy | ≥ 80% | ≥ 90% |
| AI confidence calibration | Brier score < 0.2 | Brier score < 0.1 |
| Uptime (staging, 30 days) | 99.5% | 99.9% |
| CI/CD success rate | 95% | 100% (main branch) |
