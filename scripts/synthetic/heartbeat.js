/**
 * Synthetic Monitoring — Heartbeat Probe
 * Checks all critical ITSM services and reports status.
 * Run as a cron job every 5 minutes for uptime SLA monitoring (99.9% target).
 *
 * Usage:
 *   node scripts/synthetic/heartbeat.js
 *   node scripts/synthetic/heartbeat.js --json
 *
 * Exit codes:
 *   0 = all services healthy
 *   1 = one or more services degraded/down
 */

import http from 'http';

const SERVICES = [
  { name: 'itsm-api', url: 'http://localhost:3000/health/ready', timeout: 5000 },
  { name: 'itsm-ai', url: 'http://localhost:8000/health', timeout: 5000 },
  { name: 'itsm-web', url: 'http://localhost:5173/', timeout: 5000 },
  { name: 'prometheus', url: 'http://localhost:9090/-/healthy', timeout: 5000 },
  { name: 'grafana', url: 'http://localhost:3001/api/health', timeout: 5000 },
  { name: 'alertmanager', url: 'http://localhost:9093/-/healthy', timeout: 5000 },
];

let results = [];
let allHealthy = true;

function checkService(service) {
  return new Promise((resolve) => {
    const start = Date.now();
    const req = http.get(
      service.url,
      { timeout: service.timeout },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          const latency = Date.now() - start;
          const healthy = res.statusCode >= 200 && res.statusCode < 400;
          if (!healthy) allHealthy = false;
          results.push({
            service: service.name,
            url: service.url,
            statusCode: res.statusCode,
            healthy,
            latencyMs: latency,
            checkedAt: new Date().toISOString(),
          });
          resolve();
        });
      },
    );
    req.on('timeout', () => {
      req.destroy();
      allHealthy = false;
      results.push({
        service: service.name,
        url: service.url,
        statusCode: null,
        healthy: false,
        latencyMs: service.timeout,
        error: 'timeout',
        checkedAt: new Date().toISOString(),
      });
      resolve();
    });
    req.on('error', (err) => {
      allHealthy = false;
      results.push({
        service: service.name,
        url: service.url,
        statusCode: null,
        healthy: false,
        latencyMs: null,
        error: err.message,
        checkedAt: new Date().toISOString(),
      });
      resolve();
    });
  });
}

async function run() {
  await Promise.all(SERVICES.map((s) => checkService(s)));

  if (process.argv.includes('--json')) {
    console.log(
      JSON.stringify(
        {
          healthy: allHealthy,
          checkedAt: new Date().toISOString(),
          results,
        },
        null,
        2,
      ),
    );
  } else {
    console.log(`\n🔍 ITSM Synthetic Heartbeat — ${new Date().toISOString()}\n`);
    for (const r of results) {
      const status = r.healthy ? '✅' : '❌';
      const latency = r.latencyMs ? ` (${r.latencyMs}ms)` : '';
      console.log(`${status} ${r.padEnd ? r.padEnd(20) : r.service}${latency}`);
      if (!r.healthy && r.error) {
        console.log(`   └─ ${r.error}`);
      }
    }
    console.log(`\n${allHealthy ? '✅ All services healthy' : '❌ Some services unhealthy'}\n`);
  }

  process.exit(allHealthy ? 0 : 1);
}

run().catch((err) => {
  console.error('Heartbeat failed:', err);
  process.exit(1);
});