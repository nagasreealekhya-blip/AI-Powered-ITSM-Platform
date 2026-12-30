/**
 * E2E — Mobile Ticket Submission (responsive design, WCAG 2.1 AA)
 * Verifies ticket creation works on mobile viewports (320px–768px).
 */
import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

const MOBILE_VIEWPORT = { width: 375, height: 812 }; // iPhone SE/12 class

test.describe("Mobile ticket submission", () => {
  test.use({ viewport: MOBILE_VIEWPORT });

  test("create ticket on mobile viewport", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[type="email"]', "admin@acme.com");
    await page.fill('input[type="password"]', "AdminPass123!");
    await page.click('button:has-text("Sign in")');
    await expect(page).toHaveURL("/dashboard");

    // Navigate to incidents (mobile may use hamburger menu)
    const incidentsLink = page.locator(
      'text=Incidents, [aria-label="Incidents"], nav a:has-text("Incidents")',
    );
    await expect(incidentsLink.first()).toBeVisible();
    await incidentsLink.first().click();

    await page.click(
      'button:has-text("New Ticket"), [aria-label="New Ticket"]',
    );
    await page.fill('input[id="title"]', "Mobile E2E test ticket");
    await page.fill('textarea[id="description"]', "Created on mobile viewport");
    await page.click('button:has-text("Create Ticket")');

    // Verify ticket was created (heading contains INC-)
    await expect(page.locator("h1")).toContainText("INC-");
  });

  test("mobile navigation is keyboard accessible", async ({ page }) => {
    await page.goto("/login");
    await page.fill('input[type="email"]', "admin@acme.com");
    await page.fill('input[type="password"]', "AdminPass123!");
    await page.click('button:has-text("Sign in")');

    // Tab through interactive elements
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const focused = page.locator(":focus");
    await expect(focused.first()).toBeVisible();
  });
});
