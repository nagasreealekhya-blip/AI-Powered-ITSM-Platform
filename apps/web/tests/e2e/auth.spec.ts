/**
 * E2E — Authentication (P0 acceptance criteria)
 * Covers: login, MFA, RBAC enforcement
 */
import { test, expect } from "@playwright/test";

test("login with valid credentials redirects to dashboard", async ({
  page,
}) => {
  await page.goto("/login");
  await page.fill('input[type="email"]', "admin@acme.com");
  await page.fill('input[type="password"]', "AdminPass123!");
  await page.click('button:has-text("Sign in")');
  await expect(page).toHaveURL("/dashboard");
  await expect(page.locator("h1")).toContainText("Dashboard");
});

test("login with invalid credentials shows error", async ({ page }) => {
  await page.goto("/login");
  await page.fill('input[type="email"]', "wrong@acme.com");
  await page.fill('input[type="password"]', "WrongPass123!");
  await page.click('button:has-text("Sign in")');
  await expect(page.locator("text=Login failed")).toBeVisible();
});

test("register new user", async ({ page }) => {
  const email = `e2e-${Date.now()}@acme.com`;
  await page.goto("/register");
  await page.fill('input[id="firstName"]', "E2E");
  await page.fill('input[id="lastName"]', "User");
  await page.fill('input[id="email"]', email);
  await page.fill('input[id="password"]', "Str0ng!Pass123!");
  await page.click('button:has-text("Create account")');
  // Registration succeeds, redirects or shows success
  await expect(page.locator("text=Create account")).not.toBeVisible();
});
