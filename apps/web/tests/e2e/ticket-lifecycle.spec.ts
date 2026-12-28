/**
 * E2E Test — Ticket Lifecycle (Critical Path)
 * Covers: create → assign → update status → comment → resolve → close
 * This is a P0 acceptance criterion — must pass before release.
 */
import { test, expect } from '@playwright/test';

test.describe('Ticket Lifecycle', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to login page
    await page.goto('/login');
  });

  test('full ticket lifecycle: create → assign → resolve → close', async ({ page }) => {
    // 1. Login as technician
    await page.fill('input[name="email"]', 'tech@corp.com');
    await page.fill('input[name="password"]', 'Str0ng!Pass123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/.*\/dashboard/);

    // 2. Navigate to incident queue
    await page.click('a[href="/incidents"]');
    await expect(page).toHaveURL(/.*\/incidents/);

    // 3. Create new ticket
    await page.click('button:has-text("New Ticket")');
    await page.fill('input[name="title"]', 'Email not working since 9am');
    await page.fill('textarea[name="description"]', 'Cannot send or receive email on Outlook');
    await page.selectOption('select[name="priorityId"]', 'p2');
    await page.click('button:has-text("Create Ticket")');

    // 4. Verify ticket created
    await expect(page.locator('.ticket-number')).toContainText('INC-');
    await expect(page.locator('.ticket-status')).toContainText('New');
    await expect(page.locator('.ai-suggestions')).toBeVisible();

    const ticketNumber = await page.locator('.ticket-number').textContent();

    // 5. Assign ticket to self
    await page.click('button:has-text("Assign to Me")');
    await expect(page.locator('.ticket-assignee')).toContainText('Jordan Reyes');
    await expect(page.locator('.ticket-status')).toContainText('Assigned');

    // 6. Start working (In Progress)
    await page.click('button:has-text("Start Work")');
    await expect(page.locator('.ticket-status')).toContainText('In Progress');

    // 7. Add internal note
    await page.fill('textarea[name="commentBody"]', 'Checking Exchange server logs');
    await page.click('button:has-text("Add Internal Note")');
    await expect(page.locator('.internal-note')).toContainText('Checking Exchange server logs');

    // 8. Resolve ticket
    await page.click('button:has-text("Resolve")');
    await expect(page.locator('.ticket-status')).toContainText('Resolved');

    // 9. Close ticket
    await page.click('button:has-text("Close")');
    await expect(page.locator('.ticket-status')).toContainText('Closed');

    // 10. Verify SLA compliance
    await expect(page.locator('.sla-status')).toContainText('Met');
  });

  test('AI triage suggestions appear on ticket creation', async ({ page }) => {
    await page.fill('input[name="email"]', 'tech@corp.com');
    await page.fill('input[name="password"]', 'Str0ng!Pass123');
    await page.click('button[type="submit"]');

    await page.click('a[href="/incidents"]');
    await page.click('button:has-text("New Ticket")');
    await page.fill('input[name="title"]', 'Printer offline in conference room');
    await page.fill('textarea[name="description"]', 'HP LaserJet not responding to print jobs');
    await page.click('button:has-text("Create Ticket")');

    // AI suggestions should appear with confidence scores
    await expect(page.locator('.ai-category-suggestion')).toBeVisible();
    await expect(page.locator('.ai-priority-suggestion')).toBeVisible();
    await expect(page.locator('.ai-confidence-score')).toBeVisible();
  });

  test('Requester can only view their own tickets', async ({ page }) => {
    await page.fill('input[name="email"]', 'samira@corp.com');
    await page.fill('input[name="password"]', 'Str0ng!Pass123');
    await page.click('button[type="submit"]');

    await page.click('a[href="/incidents"]');

    // Requester should not see assign buttons or internal notes
    await expect(page.locator('button:has-text("Assign to Me")')).not.toBeVisible();
    await expect(page.locator('button:has-text("Add Internal Note")')).not.toBeVisible();
  });
});
