import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOT_DIR = path.resolve(__dirname, '../../../docs/screenshots');
const PASSWORD = 'Resolve@123';

const ROUTES: { path: string; file: string; wait: string }[] = [
  { path: '/', file: '01-dashboard.png', wait: 'Operations Dashboard' },
  { path: '/incidents', file: '02-incidents.png', wait: 'Incident Management' },
  { path: '/incidents/inc-001', file: '03-incident-detail.png', wait: 'VPN gateway unreachable' },
  { path: '/catalog', file: '04-catalog.png', wait: 'Service Catalog' },
  { path: '/knowledge', file: '05-knowledge.png', wait: 'Knowledge Base' },
  { path: '/cmdb', file: '06-cmdb.png', wait: 'CMDB & Asset Management' },
  { path: '/sla', file: '07-sla.png', wait: 'SLA & Escalations' },
  { path: '/reports', file: '08-reports.png', wait: 'Reports & Analytics' },
  { path: '/admin', file: '09-admin.png', wait: 'Administration' },
  { path: '/notifications', file: '10-notifications.png', wait: 'Notifications' },
  { path: '/profile', file: '11-profile.png', wait: 'Profile' },
];

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel(/work email/i).fill('admin@resolveiq.local');
  await page.getByLabel(/^password$/i).fill(PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL('**/');
  await expect(page.getByRole('heading', { name: /Operations Dashboard/i })).toBeVisible({ timeout: 20000 });
}

test.describe('ResolveIQ full application walkthrough', () => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  test.beforeEach(async ({ page }) => {
    pageErrors.length = 0;
    consoleErrors.length = 0;
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
  });

  test('login, visit every module, use copilot, capture screenshots', async ({ page }) => {
    await login(page);

    for (const route of ROUTES) {
      await page.goto(route.path);
      await expect(page.getByText(new RegExp(route.wait, 'i')).first()).toBeVisible({ timeout: 20000 });
      await page.waitForTimeout(1100); // allow charts / animations to settle
      await page.screenshot({ path: path.join(SHOT_DIR, route.file), fullPage: false });
    }

    // Kanban view
    await page.goto('/incidents');
    await page.getByRole('button').filter({ has: page.locator('svg.lucide-layout-grid') }).first().click().catch(() => {});
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(SHOT_DIR, '12-kanban.png') });

    // AI Copilot drawer
    await page.goto('/');
    await page.locator('#copilot-fab').click();
    await expect(page.getByText(/ResolveIQ Copilot/i).first()).toBeVisible();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SHOT_DIR, '13-copilot.png') });

    // Mobile responsive
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/incidents');
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOT_DIR, '14-mobile.png') });

    // No uncaught React/runtime errors across the whole walkthrough.
    expect(pageErrors, `Page errors:\n${pageErrors.join('\n')}`).toEqual([]);
  });

  test('incident lifecycle: create via UI and see it in the list', async ({ page }) => {
    await login(page);
    await page.goto('/incidents?new=1');
    await expect(page.getByText(/Register new incident/i)).toBeVisible();
    await page.getByPlaceholder(/short summary/i).fill('E2E: printer on floor 3 offline');
    await page.getByPlaceholder(/what happened/i).fill('The floor 3 printer shows offline and users cannot print.');
    await page.getByRole('button', { name: /^analyze$/i }).click();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: /create incident/i }).last().click();
    await page.waitForURL(/\/incidents\/.+/, { timeout: 20000 });
    await expect(page.getByText(/E2E: printer/i).first()).toBeVisible();
  });
});
