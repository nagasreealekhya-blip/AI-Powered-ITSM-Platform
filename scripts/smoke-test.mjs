/* ResolveIQ API end-to-end smoke test. Usage: node scripts/smoke-test.mjs [baseUrl] */
const BASE = process.argv[2] || process.env.BASE_URL || 'http://localhost:3001';
const API = `${BASE}/api/v1`;

let pass = 0;
let fail = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    pass++;
    console.log(`  ✅ ${name}`);
  } else {
    fail++;
    failures.push(name);
    console.log(`  ❌ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function call(method, path, body, token) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function waitForHealth() {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return true;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

async function main() {
  console.log(`\n🚦 ResolveIQ smoke test against ${BASE}\n`);
  const healthy = await waitForHealth();
  check('Health endpoint reports ok', healthy);
  if (!healthy) process.exit(1);

  // Auth
  const noAuth = await call('GET', '/incidents');
  check('Protected route rejects anonymous (401)', noAuth.status === 401, `got ${noAuth.status}`);

  const login = await call('POST', '/auth/login', { email: 'admin@resolveiq.local', password: 'Resolve@123' });
  check('Admin login returns 200 + tokens', [200, 201].includes(login.status) && !!login.data?.accessToken, `got ${login.status}`);
  const token = login.data?.accessToken;
  check('Login returns permissions array', Array.isArray(login.data?.user?.permissions) && login.data.user.permissions.length > 20);

  const me = await call('GET', '/auth/me', null, token);
  check('GET /auth/me returns admin profile', me.status === 200 && me.data?.email === 'admin@resolveiq.local');

  // Dashboard
  const dash = await call('GET', '/analytics/dashboard', null, token);
  check('Dashboard returns KPIs', dash.status === 200 && typeof dash.data?.kpis?.total === 'number', `got ${dash.status}`);
  check('Dashboard has trend + distributions', Array.isArray(dash.data?.trend) && Array.isArray(dash.data?.statusDistribution));

  // Incidents
  const list = await call('GET', '/incidents?pageSize=5', null, token);
  check('Incident list paginated', list.status === 200 && Array.isArray(list.data?.data) && list.data.meta.total >= 14, `total=${list.data?.meta?.total}`);

  const detail = await call('GET', '/incidents/inc-001', null, token);
  check('Incident detail includes comments/history', detail.status === 200 && Array.isArray(detail.data?.comments) && Array.isArray(detail.data?.history));

  // Create + transition lifecycle
  const created = await call('POST', '/incidents', { title: 'Smoke test incident: printer on fire', description: 'The office printer is smoking and showing error. Multiple users affected.', category: 'Hardware', impact: 'HIGH', urgency: 'HIGH' }, token);
  check('Create incident returns number + P1', created.status === 201 && /^INC-\d{4}-\d{6}$/.test(created.data?.number) && created.data.priority === 'P1', JSON.stringify(created.data?.priority));
  const newId = created.data?.id;
  if (newId) {
    const transition = await call('POST', `/incidents/${newId}/transition`, { status: 'IN_PROGRESS' }, token);
    check('Transition NEW -> IN_PROGRESS works', [200, 201].includes(transition.status) && transition.data?.status === 'IN_PROGRESS', `got ${transition.status}`);
    const bad = await call('POST', `/incidents/${newId}/transition`, { status: 'CLOSED' }, token);
    check('Invalid transition rejected (400)', bad.status === 400, `got ${bad.status}`);
    const comment = await call('POST', `/incidents/${newId}/comments`, { body: 'Investigating now', visibility: 'INTERNAL' }, token);
    check('Internal comment added', comment.status === 201 && comment.data?.visibility === 'INTERNAL');
  }

  // AI
  const triage = await call('POST', '/ai/triage', { title: 'VPN down for all users', description: 'Cannot connect to VPN, gateway timeout, production outage' }, token);
  check('AI triage returns category + priority', triage.status === 201 && !!triage.data?.category && !!triage.data?.priority, JSON.stringify(triage.data).slice(0, 200));

  const dupes = await call('POST', '/ai/duplicates', { incidentId: 'inc-014' }, token);
  check('AI duplicate detection returns list', dupes.status === 201 && Array.isArray(dupes.data?.duplicates));

  const kb = await call('POST', '/ai/knowledge-chat', { message: 'How do I fix VPN?' }, token);
  check('RAG knowledge chat answers with citations', kb.status === 201 && typeof kb.data?.answer === 'string' && Array.isArray(kb.data?.citations));

  const insights = await call('POST', '/ai/insights', {}, token);
  check('AI insights returns metrics + recommendations', insights.status === 201 && !!insights.data?.metrics && Array.isArray(insights.data?.recommendations));

  const copilot = await call('POST', '/ai/copilot', { message: 'How many open incidents are there?' }, token);
  check('Copilot replies', copilot.status === 201 && typeof copilot.data?.reply === 'string');

  // Generic resources
  const assets = await call('GET', '/resources/assets?pageSize=3', null, token);
  check('Generic assets resource works', assets.status === 200 && Array.isArray(assets.data?.data) && assets.data.data.length > 0);

  const articles = await call('GET', '/resources/articles?pageSize=3', null, token);
  check('Generic articles resource works', articles.status === 200 && Array.isArray(articles.data?.data));

  const problems = await call('GET', '/resources/problems', null, token);
  check('Problems resource works', problems.status === 200 && problems.data.meta.total >= 3);

  const webhooks = await call('GET', '/resources/webhooks', null, token);
  check('Webhooks admin resource works', webhooks.status === 200);

  // End-user scoping
  const userLogin = await call('POST', '/auth/login', { email: 'user@resolveiq.local', password: 'Resolve@123' });
  const userToken = userLogin.data?.accessToken;
  const myIncidents = await call('GET', '/incidents', null, userToken);
  check('End user sees only own incidents', myIncidents.status === 200 && myIncidents.data.data.every((i) => i.requesterId === 'u-sam' || i.assigneeId === 'u-sam'));
  const adminOnly = await call('GET', '/resources/audit-logs', null, userToken);
  check('End user blocked from audit logs (403)', adminOnly.status === 403, `got ${adminOnly.status}`);

  console.log(`\n────────────────────────────────`);
  console.log(`Results: ${pass} passed, ${fail} failed`);
  if (fail) {
    console.log('Failed:', failures.join(', '));
    process.exit(1);
  }
  console.log('🎉 All smoke tests passed\n');
}

main().catch((e) => {
  console.error('Smoke test crashed:', e);
  process.exit(1);
});
