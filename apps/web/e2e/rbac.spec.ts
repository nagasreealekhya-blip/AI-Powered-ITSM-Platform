import { test, expect, type Page } from '@playwright/test';

const PASSWORD = 'Resolve@123';

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel(/work email/i).fill(email);
  await page.getByLabel(/^password$/i).fill(PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL('**/');
  await expect(page.getByRole('heading', { name: /Operations Dashboard/i })).toBeVisible({ timeout: 20000 });
}

test.describe('Role-based navigation and route guards', () => {
  test('end user sees only self-service navigation and is blocked from /admin', async ({ page }) => {
    await login(page, 'user@resolveiq.local');

    // Self-service entries are present.
    await expect(page.getByRole('link', { name: /^Dashboard$/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Service Catalog/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /^Requests$/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Knowledge Base/i })).toBeVisible();

    // Staff-only entries are hidden.
    await expect(page.getByRole('link', { name: /Administration/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Reports & Analytics/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /SLA & Escalations/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^Problems$/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /^Changes$/i })).toHaveCount(0);

    // Direct navigation to a guarded route renders the no-access panel.
    await page.goto('/admin');
    await expect(page.getByText(/don.t have access to this area/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('heading', { name: /^Administration$/i })).toHaveCount(0);

    // Reports is guarded too.
    await page.goto('/reports');
    await expect(page.getByText(/don.t have access to this area/i)).toBeVisible({ timeout: 15000 });
  });

  test('administrator sees the Administration area and approval queue', async ({ page }) => {
    await login(page, 'admin@resolveiq.local');
    await expect(page.getByRole('link', { name: /Administration/i })).toBeVisible();

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /^Administration$/i })).toBeVisible({ timeout: 15000 });
    // Admin defaults to the Approvals tab introduced in the completion pass.
    await expect(page.getByText(/Pending approvals/i).first()).toBeVisible({ timeout: 15000 });
  });
});
