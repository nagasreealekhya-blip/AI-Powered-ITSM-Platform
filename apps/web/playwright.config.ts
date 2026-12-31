import { defineConfig, devices } from '@playwright/test';

/**
 * E2E configuration. The API (:3001) and a web server must be running:
 *   npm run db:setup && npm run dev        # dev on :5173
 *   — or — npm run build && npm run preview -w @resolveiq/web   # preview on :4173
 * Override the target with E2E_BASE_URL.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: '../../playwright-report' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
