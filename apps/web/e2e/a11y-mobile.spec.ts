import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PASSWORD = 'Resolve@123';

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel(/work email/i).fill('admin@resolveiq.local');
  await page.getByLabel(/^password$/i).fill(PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL('**/');
  await page.waitForTimeout(1200);
}

// Key routes re-scanned at a phone viewport to catch layout/contrast issues
// that only appear on small screens.
const PAGES = [
  { path: '/', name: 'Dashboard' },
  { path: '/incidents', name: 'Incidents' },
  { path: '/catalog', name: 'Catalog' },
  { path: '/knowledge', name: 'Knowledge' },
];

test.describe('Accessibility (mobile 390×844)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const { path, name } of PAGES) {
    test(`${name} has no critical/serious axe violations on mobile`, async ({ page }) => {
      await login(page);
      await page.goto(path);
      await page.waitForTimeout(1200);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag21a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
      expect(
        blocking.map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`).join('\n'),
      ).toBe('');
    });
  }
});
