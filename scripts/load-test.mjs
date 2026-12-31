/**
 * ResolveIQ load / performance benchmark — zero external dependencies.
 *
 *   node scripts/load-test.mjs [baseUrl]
 *
 * Logs in once, then runs concurrent request pools against key read/write
 * endpoints, records latency percentiles + throughput + error rates, and writes:
 *   - docs/load-test-results.json   (raw metrics)
 *   - docs/PERFORMANCE.md           (human-readable report)
 *
 * NOTE: benchmark the API with a high throttle limit, e.g.
 *   $env:THROTTLE_LIMIT="100000"; npm run dev
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BASE = process.argv[2] || process.env.BASE_URL || 'http://localhost:3001';
const STARTED_AT = new Date().toISOString();

const loginRes = await fetch(`${BASE}/api/v1/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'admin@resolveiq.local', password: 'Resolve@123' }),
});
if (!loginRes.ok) {
  console.error('Login failed — is the API running and seeded?', loginRes.status);
  process.exit(1);
}
const { accessToken } = await loginRes.json();
const auth = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };

const SCENARIOS = [
  { name: 'Health (no auth)', method: 'GET', path: '/health', total: 200, concurrency: 20, auth: false },
  { name: 'Incident list (paged)', method: 'GET', path: '/api/v1/incidents?page=1&pageSize=20', total: 300, concurrency: 30, auth: true },
  { name: 'Dashboard analytics', method: 'GET', path: '/api/v1/analytics/dashboard', total: 150, concurrency: 15, auth: true },
  {
    name: 'AI triage (local engine + writes)', method: 'POST', path: '/api/v1/ai/triage', total: 60, concurrency: 6, auth: true,
    body: { title: 'VPN keeps disconnecting for remote staff', description: 'Multiple users report VPN gateway timeouts and high latency since this morning; all remote employees affected.' },
  },
];

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[idx] * 10) / 10;
}

async function runScenario(s) {
  let cursor = 0;
  const latencies = [];
  const statuses = {};
  let networkErrors = 0;
  const started = performance.now();

  async function worker() {
    while (cursor < s.total) {
      const i = cursor++;
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE}${s.path}`, {
          method: s.method,
          headers: s.auth ? auth : { 'Content-Type': 'application/json' },
          body: s.body ? JSON.stringify(s.body) : undefined,
        });
        await res.text().catch(() => {});
        const ms = performance.now() - t0;
        latencies.push(ms);
        statuses[res.status] = (statuses[res.status] || 0) + 1;
        if (res.status >= 500) networkErrors++;
      } catch (e) {
        networkErrors++;
        latencies.push(performance.now() - t0);
      }
    }
  }

  await Promise.all(Array.from({ length: s.concurrency }, worker));
  const durationS = (performance.now() - started) / 1000;
  const sorted = [...latencies].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const okCount = Object.entries(statuses).filter(([code]) => code.startsWith('2')).reduce((a, [, n]) => a + n, 0);
  return {
    scenario: s.name,
    requests: s.total,
    concurrency: s.concurrency,
    durationS: Math.round(durationS * 100) / 100,
    rps: Math.round((s.total / durationS) * 10) / 10,
    latencyMs: {
      min: Math.round(sorted[0] * 10) / 10,
      mean: Math.round((sum / sorted.length) * 10) / 10,
      p50: percentile(sorted, 50),
      p90: percentile(sorted, 90),
      p95: percentile(sorted, 95),
      p99: percentile(sorted, 99),
      max: Math.round(sorted[sorted.length - 1] * 10) / 10,
    },
    statuses,
    networkErrors,
    errorRatePct: Math.round(((s.total - okCount) / s.total) * 1000) / 10,
  };
}

const results = [];
for (const s of SCENARIOS) {
  process.stdout.write(`▶ ${s.name} … `);
  const r = await runScenario(s);
  results.push(r);
  console.log(`${r.rps} req/s · p95 ${r.latencyMs.p95}ms · errors ${r.errorRatePct}%`);
}

const report = {
  generatedAt: STARTED_AT,
  baseUrl: BASE,
  runtime: { node: process.version, platform: `${os.type()} ${os.release()}`, cpus: os.cpus().length, memoryGb: Math.round(os.totalmem() / 1e9) },
  notes: [
    'Benchmark executed against the NestJS API with the SQLite development database and the in-process SLA/outbox timers active.',
    'The global rate limiter was raised via THROTTLE_LIMIT for the benchmark; default production value is 300 req/min/IP.',
    'Results are from a single shared development machine and are meant to show relative behaviour, not production capacity.',
  ],
  results,
};

mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
writeFileSync(path.join(ROOT, 'docs', 'load-test-results.json'), JSON.stringify(report, null, 2));

const rows = results.map((r) =>
  `| ${r.scenario} | ${r.requests} | ${r.concurrency} | ${r.rps} | ${r.latencyMs.p50} | ${r.latencyMs.p95} | ${r.latencyMs.p99} | ${r.latencyMs.max} | ${r.errorRatePct}% |`
).join('\n');

const md = `# Performance & Load Test Report

**Generated:** ${STARTED_AT}
**Target:** \`${BASE}\`
**Environment:** Node ${report.runtime.node} · ${report.runtime.platform} · ${report.runtime.cpus} vCPU · ${report.runtime.memoryGb} GB RAM · SQLite (dev)

> ${report.notes.join('  \n> ')}

## Results

| Scenario | Requests | Concurrency | Throughput (req/s) | p50 (ms) | p95 (ms) | p99 (ms) | Max (ms) | Error rate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
${rows}

Latency is measured end-to-end through the HTTP stack on the API host. The **Dashboard analytics** scenario is the
heaviest read path (multiple Prisma aggregations/group-by queries); **AI triage** exercises the deterministic local
engine plus audit/suggestion writes.

## How to reproduce

\`\`\`powershell
# from C:\\dev\\resolveiq — raise the limiter for the benchmark window
$env:THROTTLE_LIMIT="100000"
npm run dev
# in another terminal:
node scripts/load-test.mjs
\`\`\`

Raw metrics: [\`load-test-results.json\`](./load-test-results.json).

## Interpretation & scaling notes

- Read endpoints (health, incident list) are comfortably fast on SQLite; the dashboard aggregation is the most expensive read.
- For production scale, switch to PostgreSQL + Redis, move SLA/outbox work to BullMQ workers, add indexes/connection pooling,
  and place the API behind a load balancer. Re-run this script (or k6) against the staged environment for capacity planning.
`;
writeFileSync(path.join(ROOT, 'docs', 'PERFORMANCE.md'), md);

const bad = results.filter((r) => r.errorRatePct > 5);
console.log(`\n✅ Report written to docs/PERFORMANCE.md (${results.length} scenarios)`);
process.exit(bad.length ? 1 : 0);
