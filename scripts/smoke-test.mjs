/* ResolveIQ API end-to-end smoke test. Usage: node scripts/smoke-test.mjs [baseUrl] */
import { createHmac } from 'node:crypto';

// Minimal RFC 6238 TOTP (base32 secret, SHA1, 6 digits, 30s) for the MFA checks.
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32Decode(s) {
  const clean = s.replace(/=+$/g, '').toUpperCase();
  let bits = 0, value = 0; const bytes = [];
  for (const ch of clean) { const i = B32.indexOf(ch); if (i < 0) continue; value = (value << 5) | i; bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(bytes);
}
function totpNow(secret) {
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', b32Decode(secret)).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | ((h[o + 1] & 0xff) << 16) | ((h[o + 2] & 0xff) << 8) | (h[o + 3] & 0xff);
  return String(n % 1_000_000).padStart(6, '0');
}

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

  // ── Hardening regression: user edit without a password ────────────────────
  const newUser = await call('POST', '/users', {
    email: `smoke.user.${Date.now()}@resolveiq.local`, password: 'Smoke@12345',
    firstName: 'Smoke', lastName: 'Tester', role: 'AGENT',
  }, token);
  const newUserId = newUser.data?.id;
  check('Admin creates a user', newUser.status === 201 && !!newUserId, `got ${newUser.status}`);
  if (newUserId) {
    const editNoPw = await call('PATCH', `/users/${newUserId}`, { jobTitle: 'Updated Title' }, token);
    check('Edit user without password succeeds (regression)', editNoPw.status === 200 && editNoPw.data?.jobTitle === 'Updated Title', `got ${editNoPw.status}`);
    const loginStill = await call('POST', '/auth/login', { email: newUser.data.email, password: 'Smoke@12345' });
    check('Password unchanged after password-less edit', loginStill.status === 200 && !!loginStill.data?.accessToken);
  }

  // ── AI object-level authorization (BOLA) ─────────────────────────────────
  const bola = await call('POST', '/ai/draft-reply', { incidentId: 'inc-002' }, userToken);
  check('AI draft-reply denies access to another user’s incident (403)', bola.status === 403, `got ${bola.status}`);
  const ownAi = await call('POST', '/ai/draft-reply', { incidentId: 'inc-001' }, userToken);
  check('AI draft-reply works for an owned incident', ownAi.status === 201 && typeof ownAi.data?.body === 'string', `got ${ownAi.status}`);

  // ── Scoped analytics for end users ───────────────────────────────────────
  const userDash = await call('GET', '/analytics/dashboard', null, userToken);
  check('Scoped dashboard returns KPIs', userDash.status === 200 && typeof userDash.data?.kpis?.total === 'number', `got ${userDash.status}`);
  check('End-user dashboard recent list is row-scoped', Array.isArray(userDash.data?.recentIncidents) && userDash.data.recentIncidents.every((i) => i.requesterId === 'u-sam' || i.assigneeId === 'u-sam'));

  // ── Generic resource authorization / visibility ────────────────────────────
  const approvalsForUser = await call('GET', '/resources/approvals', null, userToken);
  check('End user blocked from approvals resource (403)', approvalsForUser.status === 403, `got ${approvalsForUser.status}`);
  const articlesForUser = await call('GET', '/resources/articles?pageSize=100', null, userToken);
  check('End user only sees PUBLISHED knowledge articles', articlesForUser.status === 200 && articlesForUser.data.data.every((a) => a.status === 'PUBLISHED'));

  // ── Workflow rules engine (seeded wf-1: Network → team-net + P2) ─────────
  const wfIncident = await call('POST', '/incidents', {
    title: 'Smoke workflow: network switch flapping',
    description: 'Packet loss and port errors on the floor 2 access switch.',
    category: 'Network', impact: 'MEDIUM', urgency: 'MEDIUM',
  }, token);
  check('Workflow auto-routes Network incident (team + priority)', wfIncident.status === 201 && wfIncident.data?.teamId === 'team-net' && wfIncident.data?.priority === 'P2', `team=${wfIncident.data?.teamId} priority=${wfIncident.data?.priority}`);

  // ── Request → approval → fulfilment lifecycle ─────────────────────────────
  const approvableService = await call('POST', '/resources/services', {
    name: `Smoke Approvable Service ${Date.now()}`, requiresApproval: true, isActive: true,
  }, token);
  const serviceId = approvableService.data?.id;
  const createdRequest = await call('POST', '/resources/requests', {
    title: 'Smoke request needing approval', serviceId, formData: { laptop: 'X1' },
  }, userToken);
  const requestId = createdRequest.data?.id;
  check('End user creates a service request', createdRequest.status === 201 && !!requestId, `got ${createdRequest.status}`);
  if (requestId) {
    const submit = await call('POST', `/requests/${requestId}/submit`, {}, userToken);
    check('Submit moves request to PENDING_APPROVAL', [200, 201].includes(submit.status) && submit.data?.status === 'PENDING_APPROVAL', `got ${submit.status} ${submit.data?.status ?? ''}`);
    const userApprove = await call('POST', `/requests/${requestId}/approve`, { comment: 'nope' }, userToken);
    check('End user cannot approve (403)', userApprove.status === 403, `got ${userApprove.status}`);

    const leadLogin = await call('POST', '/auth/login', { email: 'lead@resolveiq.local', password: 'Resolve@123' });
    const leadToken = leadLogin.data?.accessToken;
    const approve = await call('POST', `/requests/${requestId}/approve`, { comment: 'Approved by smoke lead' }, leadToken);
    check('Team lead approves request', [200, 201].includes(approve.status) && approve.data?.status === 'APPROVED', `got ${approve.status} ${approve.data?.status ?? ''}`);

    const agentLogin = await call('POST', '/auth/login', { email: 'agent@resolveiq.local', password: 'Resolve@123' });
    const agentToken = agentLogin.data?.accessToken;
    const fulfill = await call('POST', `/requests/${requestId}/fulfill`, { notes: 'Provisioned and delivered' }, agentToken);
    check('Agent fulfils approved request', [200, 201].includes(fulfill.status) && fulfill.data?.status === 'FULFILLED', `got ${fulfill.status}`);

    const requestComment = await call('POST', `/requests/${requestId}/comments`, { body: 'Thanks, received.' }, userToken);
    check('Requester can comment on their request', requestComment.status === 201 && requestComment.data?.visibility === 'PUBLIC');
  }

  // ── Knowledge versioning ──────────────────────────────────────────────────
  const smokeArticle = await call('POST', '/resources/articles', { title: `Smoke KB ${Date.now()}`, content: 'Version one body.', status: 'DRAFT' }, token);
  const articleId = smokeArticle.data?.id;
  if (articleId) {
    const updateArticle = await call('PATCH', `/knowledge/articles/${articleId}`, { content: 'Version two body.' }, token);
    check('Versioned article update increments version', updateArticle.status === 200 && updateArticle.data?.version === 2, `v=${updateArticle.data?.version}`);
    const versions = await call('GET', `/knowledge/articles/${articleId}/versions`, null, token);
    check('Article version snapshot is listed', versions.status === 200 && Array.isArray(versions.data) && versions.data.length >= 1, `got ${versions.status}`);
  }

  // ── Saved report runner ───────────────────────────────────────────────────
  const reportDef = await call('POST', '/resources/reports', {
    name: `Smoke Report ${Date.now()}`, type: 'INCIDENT_SUMMARY', entity: 'incident', format: 'CSV',
  }, token);
  if (reportDef.data?.id) {
    const run = await call('POST', `/analytics/reports/${reportDef.data.id}/run`, {}, token);
    check('Saved report runs and returns CSV', [200, 201].includes(run.status) && typeof run.data === 'string' && run.data.includes(','), `got ${run.status}`);
  }

  // ── Manual SLA scan ───────────────────────────────────────────────────────
  const scan = await call('POST', '/sla/scan', {}, token);
  check('Manual SLA scan returns breach/escalation counts', [200, 201].includes(scan.status) && typeof scan.data?.response === 'number' && typeof scan.data?.escalations === 'number', JSON.stringify(scan.data).slice(0, 140));

  // ── Attachment upload security ────────────────────────────────────────────
  const goodForm = new FormData();
  goodForm.append('file', new Blob(['ResolveIQ smoke attachment content'], { type: 'text/plain' }), 'smoke-note.txt');
  const goodUpload = await fetch(`${API}/incidents/inc-001/attachments`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: goodForm });
  const goodUploadData = await goodUpload.json().catch(() => null);
  check('Attachment upload accepts .txt', goodUpload.status === 201 && goodUploadData?.originalName === 'smoke-note.txt', `got ${goodUpload.status}`);

  const badForm = new FormData();
  badForm.append('file', new Blob([Buffer.from([0x4d, 0x5a])], { type: 'application/octet-stream' }), 'payload.exe');
  const badUpload = await fetch(`${API}/incidents/inc-001/attachments`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: badForm });
  check('Attachment upload rejects .exe (400)', badUpload.status === 400, `got ${badUpload.status}`);

  // ── Email pipeline (json transport in dev, SMTP when configured) ──────────
  const emailTest = await call('POST', '/notifications/email-test', {}, token);
  check('Test email delivered through configured transport', [200, 201].includes(emailTest.status) && emailTest.data?.delivered === true && ['json', 'smtp'].includes(emailTest.data?.transport), JSON.stringify(emailTest.data).slice(0, 140));

  // ── TOTP MFA lifecycle (always disables at the end) ───────────────────────
  const adminEmail = 'admin@resolveiq.local';
  const mfaSetup = await call('POST', '/auth/mfa/setup', {}, token);
  const mfaSecret = mfaSetup.data?.secret;
  check('MFA setup returns secret + otpauth URI', [200, 201].includes(mfaSetup.status) && /^[A-Z2-7]{32}$/.test(mfaSecret ?? '') && String(mfaSetup.data?.otpauthUrl ?? '').includes('otpauth://'), `got ${mfaSetup.status}`);
  if (mfaSecret) {
    const enable = await call('POST', '/auth/mfa/enable', { code: totpNow(mfaSecret) }, token);
    const recoveryCodes = Array.isArray(enable.data?.recoveryCodes) ? enable.data.recoveryCodes : [];
    check('MFA enable accepts a valid code and issues recovery codes', [200, 201].includes(enable.status) && enable.data?.enabled === true && recoveryCodes.length === 10, `got ${enable.status} codes=${recoveryCodes.length}`);

    const challenged = await call('POST', '/auth/login', { email: adminEmail, password: 'Resolve@123' });
    check('Login without code is MFA-challenged', challenged.status === 200 && challenged.data?.mfaRequired === true, `got ${challenged.status}`);

    const mfaLogin = await call('POST', '/auth/login', { email: adminEmail, password: 'Resolve@123', mfaCode: totpNow(mfaSecret) });
    check('Login with valid MFA code returns tokens', mfaLogin.status === 200 && !!mfaLogin.data?.accessToken, `got ${mfaLogin.status}`);

    if (recoveryCodes.length) {
      const recoveryLogin = await call('POST', '/auth/login', { email: adminEmail, password: 'Resolve@123', mfaCode: recoveryCodes[0] });
      check('Login with a recovery code returns tokens', recoveryLogin.status === 200 && !!recoveryLogin.data?.accessToken, `got ${recoveryLogin.status}`);
      const reuse = await call('POST', '/auth/login', { email: adminEmail, password: 'Resolve@123', mfaCode: recoveryCodes[0] });
      check('Recovery code is single-use (reuse rejected 401)', reuse.status === 401, `got ${reuse.status}`);
    }

    const badCode = await call('POST', '/auth/login', { email: adminEmail, password: 'Resolve@123', mfaCode: '000000' });
    check('Login rejects an invalid MFA code (401)', badCode.status === 401, `got ${badCode.status}`);

    const disable = await call('POST', '/auth/mfa/disable', { code: totpNow(mfaSecret) }, token);
    check('MFA disable accepts a valid code', [200, 201].includes(disable.status) && disable.data?.enabled === false, `got ${disable.status}`);

    const normalLogin = await call('POST', '/auth/login', { email: adminEmail, password: 'Resolve@123' });
    check('Password login works again after MFA disabled', normalLogin.status === 200 && !!normalLogin.data?.accessToken, `got ${normalLogin.status}`);
  }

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
