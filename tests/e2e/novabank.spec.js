import { test, expect } from '@playwright/test';

test.describe('NOVA BANK End-to-End Verification', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.clear());
  });

  test('Landing page, Light/Dark theme switching & reload persistence', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Banking, Reimagined.');

    // Toggle from dark to light
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Reload and confirm light theme persists
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Toggle back to dark
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });

  test('Customer signup, dashboard load, money transfer, and logout', async ({ page }) => {
    await page.goto('/customer/signup');
    await page.fill('#signup-name', 'E2E Test Customer');
    await page.fill('#signup-email', 'e2e.customer@novabank.demo');
    await page.fill('#signup-phone', '+91-98123-45678');
    await page.fill('#signup-password', 'NovaPass@2026');
    await page.fill('#signup-confirm', 'NovaPass@2026');
    await page.getByTestId('signup-submit').click();

    await expect(page).toHaveURL(/\/customer\/dashboard/);
    await expect(page.getByTestId('total-balance')).toContainText('15,000.00');

    // Navigate to Transfer Money tab and execute transfer to Priya (409100020001)
    await page.getByRole('button', { name: 'Transfer Money' }).click();
    await page.fill('#tx-recipient', '409100020001');
    await page.fill('#tx-amount', '2500');
    await page.fill('#tx-desc', 'Playwright E2E Payment');
    await page.getByTestId('transfer-submit').click();

    // Confirm modal
    await page.getByRole('button', { name: 'Confirm & Send' }).click();
    await expect(page.getByTestId('transfer-receipt')).toBeVisible();
    await expect(page.getByTestId('transfer-receipt')).toContainText('12,500.00');

    // Logout
    await page.getByTestId('logout-button').click();
    await expect(page).toHaveURL(/\/customer\/login/);
  });

  test('Role isolation: Employee cannot access Admin or Owner dashboards', async ({ page }) => {
    await page.goto('/employee/login');
    await page.getByTestId('fill-demo-credentials').click();
    await page.getByTestId('login-submit').click();

    await expect(page).toHaveURL(/\/employee\/dashboard/);
    await expect(page.getByText('Customer Directory Lookup')).toBeHidden();

    // Attempt direct navigation to /admin/dashboard
    await page.goto('/admin/dashboard');
    await expect(page.getByText('403 — Unauthorized Access')).toBeVisible();

    // Attempt direct navigation to /owner/dashboard
    await page.goto('/owner/dashboard');
    await expect(page.getByText('403 — Unauthorized Access')).toBeVisible();
  });

  test('Admin login, customer metrics, and Owner portal access', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByTestId('fill-demo-credentials').click();
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await expect(page.getByTestId('admin-total-customers')).toBeVisible();

    await page.getByTestId('logout-button').click();

    await page.goto('/owner/login');
    await page.getByTestId('fill-demo-credentials').click();
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/\/owner\/dashboard/);
    await expect(page.getByText('Executive Command')).toBeVisible();
  });
});
