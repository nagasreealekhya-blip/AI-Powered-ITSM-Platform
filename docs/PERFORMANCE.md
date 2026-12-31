# Performance & Load Test Report

**Generated:** 2026-12-31T15:48:37.824Z
**Target:** `http://localhost:3001`
**Environment:** Node v24.18.0 · Windows_NT 10.0.26300 · 12 vCPU · 17 GB RAM · SQLite (dev)

> Benchmark executed against the NestJS API with the SQLite development database and the in-process SLA/outbox timers active.  
> The global rate limiter was raised via THROTTLE_LIMIT for the benchmark; default production value is 300 req/min/IP.  
> Results are from a single shared development machine and are meant to show relative behaviour, not production capacity.

## Results

| Scenario | Requests | Concurrency | Throughput (req/s) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Error rate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Health (no auth) | 200 | 20 | 401.2 | 40.4 | 98.5 | 115.6 | 116.6 | 0% |
| Incident list (paged) | 300 | 30 | 138.9 | 207.8 | 274 | 294.7 | 313.8 | 0% |
| Dashboard analytics | 150 | 15 | 92.9 | 157.3 | 192.3 | 244.1 | 247.7 | 0% |
| AI triage (local engine + writes) | 60 | 6 | 16.5 | 192 | 678.3 | 3330.1 | 3330.1 | 0% |

Latency is measured end-to-end through the HTTP stack on the API host. The **Dashboard analytics** scenario is the
heaviest read path (multiple Prisma aggregations/group-by queries); **AI triage** exercises the deterministic local
engine plus audit/suggestion writes.

## How to reproduce

```powershell
# from C:\dev\resolveiq — raise the limiter for the benchmark window
$env:THROTTLE_LIMIT="100000"
npm run dev
# in another terminal:
node scripts/load-test.mjs
```

Raw metrics: [`load-test-results.json`](./load-test-results.json).

## Interpretation & scaling notes

- Read endpoints (health, incident list) are comfortably fast on SQLite; the dashboard aggregation is the most expensive read.
- For production scale, switch to PostgreSQL + Redis, move SLA/outbox work to BullMQ workers, add indexes/connection pooling,
  and place the API behind a load balancer. Re-run this script (or k6) against the staged environment for capacity planning.
