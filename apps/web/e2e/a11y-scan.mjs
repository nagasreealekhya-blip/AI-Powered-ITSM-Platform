/**
 * Accessibility audit — logs in and scans every key route with axe-core (WCAG 2.1 A/AA).
 * Writes docs/ACCESSIBILITY.md and prints a summary. Run against the live app:
 *   node apps/web/e2e/a11y-scan.mjs [baseUrl]
 */
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');
const BASE = process.argv[2] || process.env.E2E_BASE_URL || 'http://localhost:5173';
const PASSWORD = 'Resolve@123';

const PAGES = [
  ['/', 'Dashboard'],
  ['/incidents', 'Incidents'],
  ['/incidents/inc-001', 'Incident Detail'],
  ['/catalog', 'Service Catalog'],
  ['/knowledge', 'Knowledge'],
  ['/cmdb', 'CMDB'],
  ['/sla', 'SLA'],
  ['/reports', 'Reports'],
  ['/admin', 'Admin'],
  ['/notifications', 'Notifications'],
  ['/profile', 'Profile'],
];
const ORDER = { critical: 0, serious: 1, moderate: 2, minor: 3 };

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));

await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.fill('#email', 'admin@resolveiq.local');
await page.fill('#password', PASSWORD);
await page.getByRole('button', { name: /sign in/i }).click();
await page.waitForURL('**/');
await page.waitForTimeout(1800);

const findings = new Map();
for (const [route, name] of PAGES) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(1300);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag21a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  for (const v of results.violations) {
    if (!findings.has(v.id)) {
      findings.set(v.id, { id: v.id, impact: v.impact, help: v.help, description: v.description, helpUrl: v.helpUrl, pages: new Set(), nodes: 0, sample: v.nodes[0]?.html?.slice(0, 220) ?? '' });
    }
    const f = findings.get(v.id);
    f.pages.add(name);
    f.nodes += v.nodes.length;
  }
  process.stdout.write(`✓ ${name}\n`);
}
await browser.close();

const list = [...findings.values()]
  .map((f) => ({ ...f, pages: [...f.pages] }))
  .sort((a, b) => (ORDER[a.impact] ?? 9) - (ORDER[b.impact] ?? 9) || b.nodes - a.nodes);

const counts = list.reduce((acc, f) => { acc[f.impact] = (acc[f.impact] || 0) + 1; return acc; }, {});
const nodeCounts = list.reduce((acc, f) => { acc[f.impact] = (acc[f.impact] || 0) + f.nodes; return acc; }, {});

const icon = { critical: '🔴', serious: '🟠', moderate: '🟡', minor: '⚪' };
const rows = list.map((f) =>
  `| ${icon[f.impact] ?? '•'} ${f.impact} | [\`${f.id}\`](${f.helpUrl}) | ${f.help} | ${f.nodes} | ${f.pages.join(', ')} |`
).join('\n');

const details = list.map((f) => `### ${icon[f.impact] ?? ''} \`${f.id}\` — ${f.help}

- **Impact:** ${f.impact} · **Instances:** ${f.nodes}
- **Pages:** ${f.pages.join(', ')}
- **What it means:** ${f.description}
- **Example:** \`${f.sample.replace(/`/g, "'").replace(/\s+/g, ' ').slice(0, 200)}\`
`).join('\n');

const md = `# Accessibility Report (WCAG 2.1 A/AA)

**Generated:** ${new Date().toISOString()}
**Target:** ${BASE}
**Tool:** [axe-core](https://github.com/dequelabs/axe-core) via \`@axe-core/playwright\`
**Pages scanned:** ${PAGES.length} (authenticated as administrator, 1440×900)

## Summary

| Impact | Rule types | Total instances |
|---|---:|---:|
| 🔴 Critical | ${counts.critical ?? 0} | ${nodeCounts.critical ?? 0} |
| 🟠 Serious | ${counts.serious ?? 0} | ${nodeCounts.serious ?? 0} |
| 🟡 Moderate | ${counts.moderate ?? 0} | ${nodeCounts.moderate ?? 0} |
| ⚪ Minor | ${counts.minor ?? 0} | ${nodeCounts.minor ?? 0} |

${list.length === 0 ? '✅ **No WCAG A/AA violations found.**' : `## Violations\n\n| Impact | Rule | Description | Instances | Pages |\n|---|---|---|---:|---|\n${rows}\n\n## Details\n\n${details}`}

## Runtime page errors during scan

${pageErrors.length ? pageErrors.map((e) => `- ${e}`).join('\n') : 'None.'}

## How to reproduce

\`\`\`powershell
# with the app running (npm run dev)
node apps/web/e2e/a11y-scan.mjs
\`\`\`

A permanent Playwright assertion lives in \`apps/web/e2e/a11y.spec.ts\`.
`;
writeFileSync(path.join(ROOT, 'docs', 'ACCESSIBILITY.md'), md);

console.log('\n=== A11Y SUMMARY ===');
console.log('rules by impact:', JSON.stringify(counts), '| instances:', JSON.stringify(nodeCounts));
for (const f of list.filter((x) => x.impact === 'critical' || x.impact === 'serious')) {
  console.log(`${f.impact.toUpperCase()} ${f.id} (${f.nodes}x) on ${[...f.pages].join(', ')}`);
}
console.log(`Report: docs/ACCESSIBILITY.md (${list.length} rule types)`);
process.exit(0);
