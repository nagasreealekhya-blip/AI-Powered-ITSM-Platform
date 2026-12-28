/**
 * k6 Load Test — ITSM Platform
 * Scenarios:
 *   1. Browse tickets (500 concurrent)
 *   2. Ticket creation burst (100/min)
 *   3. AI triage endpoint
 *   4. Auth login spike
 *
 * Targets: p95 < 500ms API, 0% 5xx, p95 < 2s browse
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const errorRate = new Rate('errors');

export const options = {
  stages: [
    { duration: '2m', target: 100 },  // ramp up
    { duration: '5m', target: 500 },  // peak load
    { duration: '2m', target: 0 },    // ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],  // p95 < 500ms
    errors: ['rate<0.01'],             // < 1% errors
    http_req_failed: ['rate<0.01'],    // < 1% failed requests
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3000';
const ACCESS_TOKEN = __ENV.ACCESS_TOKEN || '';

// Helper: get auth headers
function authHeaders() {
  return {
    headers: {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
  };
}

// ---------------------------------------------------------------------------
// Scenario 1: Browse tickets
// ---------------------------------------------------------------------------
export function browseTickets() {
  const res = http.get(`${BASE_URL}/api/v1/incidents?page=1&limit=20`, authHeaders());
  const ok = check(res, {
    'browse tickets status 200': (r) => r.status === 200,
    'browse tickets p95 under 500ms': (r) => r.timings.duration < 500,
  });
  errorRate.add(!ok);
  sleep(1);
}

// ---------------------------------------------------------------------------
// Scenario 2: Create ticket burst
// ---------------------------------------------------------------------------
export function createTicket() {
  const payload = JSON.stringify({
    title: `Load test ticket ${Date.now()}`,
    description: 'Created by k6 load test',
    source: 'api',
  });
  const res = http.post(`${BASE_URL}/api/v1/incidents`, payload, authHeaders());
  const ok = check(res, {
    'create ticket status 201': (r) => r.status === 201,
    'create ticket has ticketNumber': (r) => r.json('ticketNumber') !== undefined,
  });
  errorRate.add(!ok);
  sleep(2);
}

// ---------------------------------------------------------------------------
// Scenario 3: AI triage
// ---------------------------------------------------------------------------
export function aiTriage() {
  const payload = JSON.stringify({
    title: 'Outlook not connecting',
    description: 'Cannot send or receive email in Outlook',
    tenantId: '00000000-0000-0000-0000-000000000001',
  });
  const res = http.post(`${BASE_URL}/api/v1/ai/triage`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  const ok = check(res, {
    'ai triage status 200': (r) => r.status === 200,
    'ai triage has suggestions': (r) => r.json('suggestions') !== undefined,
  });
  errorRate.add(!ok);
  sleep(3);
}

// ---------------------------------------------------------------------------
// Scenario 4: Auth login spike
// ---------------------------------------------------------------------------
export function loginSpike() {
  const payload = JSON.stringify({
    email: 'admin@acme.com',
    password: 'AdminPass123!',
  });
  const res = http.post(`${BASE_URL}/api/v1/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  const ok = check(res, {
    'login status 200': (r) => r.status === 200,
    'login returns accessToken': (r) => r.json('data.accessToken') !== undefined,
  });
  errorRate.add(!ok);
  sleep(1);
}