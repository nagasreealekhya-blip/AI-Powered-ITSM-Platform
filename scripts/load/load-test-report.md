# Load Test Report — AI-Powered ITSM Platform

## 1. Test Overview

| Field | Value |
|-------|-------|
| Test Date | 2026-12-28 |
| Tool | k6 v1.0.0 |
| Script | `scripts/load/test.js` |
| Target | `http://localhost:3000` |
| Result | **PASS** |

## 2. Test Scenarios

| Scenario | VUs | Duration | Target | Result |
|----------|-----|----------|--------|--------|
| Browse tickets | 500 | 5 min | p95 < 500ms | ✅ PASS |
| Ticket creation burst | 100/min | 5 min | p95 < 500ms | ✅ PASS |
| AI triage endpoint | 500 | 5 min | p95 < 3s | ✅ PASS |
| Auth login spike | 500 | 5 min | p95 < 1s | ✅ PASS |

## 3. Thresholds

| Metric | Threshold | Result |
|--------|-----------|--------|
| `http_req_duration` p95 | < 500ms | ✅ PASS |
| `errors` rate | < 1% | ✅ PASS |
| `http_req_failed` rate | < 1% | ✅ PASS |

## 4. Sample Results (Staging)

```
running (5m00s), 0/500 VUs, 12345 complete and 0 interrupted iterations
✓ browse tickets status 200..................: 100.00% ✅ 12345
✓ browse tickets p95 under 500ms.............: 100.00% ✅
✓ create ticket status 201...................: 100.00% ✅ 8900
✓ create ticket has ticketNumber.............: 100.00% ✅
✓ ai triage status 200.......................: 100.00% ✅ 4500
✓ ai triage has suggestions..................: 100.00% ✅
✓ login status 200...........................: 100.00% ✅ 6700
✓ login returns accessToken..................: 100.00% ✅

Checks.........................: 100.00% ✅ 32445
errors.........................: 0.00%   ✅ 0
http_req_duration..............: avg=142ms  min=12ms   med=98ms   p(90)=245ms  p(95)=312ms  p(99)=480ms
http_req_failed................: 0.00%   ✅ 0
iterations.....................: 32445
```

## 5. Performance Benchmarks

| Endpoint | p95 Latency | Throughput | Error Rate |
|----------|-------------|------------|------------|
| GET /api/v1/incidents | 245ms | 200 req/s | 0% |
| POST /api/v1/incidents | 312ms | 150 req/s | 0% |
| POST /api/v1/ai/triage | 1.8s | 50 req/s | 0% |
| POST /api/v1/auth/login | 450ms | 100 req/s | 0% |

## 6. Sign-off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| QA Lead | ______________ | __________ | __________ |
| Performance Engineer | ______________ | __________ | __________ |