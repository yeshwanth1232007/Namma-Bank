import { chromium } from '@playwright/test';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SHOTS_DIR = path.join(ROOT, 'screenshots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForServer(url, retries = 30) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await wait(500);
  }
  throw new Error('Preview server did not start in time');
}

async function main() {
  const server = spawn(
    'node',
    ['./node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4175'],
    { cwd: ROOT, stdio: 'ignore' }
  );

  const baseUrl = 'http://127.0.0.1:4175';
  try {
    await waitForServer(baseUrl);
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1366, height: 820 } });
    const page = await context.newPage();

    // 1. Landing Page (Dark Mode)
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.localStorage.setItem('novabank_theme', 'dark'));
    await page.reload({ waitUntil: 'networkidle' });
    await wait(400);
    await page.screenshot({ path: path.join(SHOTS_DIR, '01_landing_page.png'), fullPage: false });
    await page.screenshot({ path: path.join(SHOTS_DIR, '15_dark_mode.png'), fullPage: false });

    // 14. Light Mode
    await page.getByTestId('theme-toggle').click();
    await wait(350);
    await page.screenshot({ path: path.join(SHOTS_DIR, '14_light_mode.png'), fullPage: false });
    // Restore dark mode for fintech showcase
    await page.getByTestId('theme-toggle').click();
    await wait(300);

    // 2. Customer Login
    await page.goto(`${baseUrl}/customer/login`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SHOTS_DIR, '02_customer_login.png') });

    // 3. Customer Signup
    await page.goto(`${baseUrl}/customer/signup`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SHOTS_DIR, '03_customer_signup.png') });

    // 4-7. Customer Dashboard, Accounts, Transactions, Money Transfer
    await page.goto(`${baseUrl}/customer/login`, { waitUntil: 'networkidle' });
    await page.getByTestId('fill-demo-credentials').click();
    await page.getByTestId('login-submit').click();
    await page.waitForURL('**/customer/dashboard');
    await wait(600);
    await page.screenshot({ path: path.join(SHOTS_DIR, '04_customer_dashboard.png') });

    await page.getByRole('button', { name: 'My Accounts' }).click();
    await wait(350);
    await page.screenshot({ path: path.join(SHOTS_DIR, '05_account_details.png') });

    await page.getByRole('button', { name: 'Transactions' }).click();
    await wait(350);
    await page.screenshot({ path: path.join(SHOTS_DIR, '06_transaction_history.png') });

    await page.getByRole('button', { name: 'Transfer Money' }).click();
    await page.fill('#tx-recipient', '409100020001');
    await page.fill('#tx-amount', '5000');
    await page.fill('#tx-desc', 'Hackathon Live Transfer Demo');
    await page.getByTestId('transfer-submit').click();
    await page.getByRole('button', { name: 'Confirm & Send' }).click();
    await page.getByTestId('transfer-receipt').waitFor({ state: 'visible' });
    await wait(300);
    await page.screenshot({ path: path.join(SHOTS_DIR, '07_money_transfer.png') });

    // 16. Responsive Mobile View
    await page.getByRole('button', { name: 'Overview' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await wait(450);
    await page.screenshot({ path: path.join(SHOTS_DIR, '16_responsive_interface.png') });
    await page.setViewportSize({ width: 1366, height: 820 });

    await page.getByTestId('logout-button').click();
    await page.waitForURL('**/customer/login');

    // 8-9. Employee Login & Dashboard
    await page.goto(`${baseUrl}/employee/login`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SHOTS_DIR, '08_employee_login.png') });
    await page.getByTestId('fill-demo-credentials').click();
    await page.getByTestId('login-submit').click();
    await page.waitForURL('**/employee/dashboard');
    await wait(500);
    await page.screenshot({ path: path.join(SHOTS_DIR, '09_employee_dashboard.png') });
    await page.getByTestId('logout-button').click();

    // 10-11. Admin Login & Dashboard
    await page.goto(`${baseUrl}/admin/login`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SHOTS_DIR, '10_admin_login.png') });
    await page.getByTestId('fill-demo-credentials').click();
    await page.getByTestId('login-submit').click();
    await page.waitForURL('**/admin/dashboard');
    await wait(500);
    await page.screenshot({ path: path.join(SHOTS_DIR, '11_admin_dashboard.png') });
    await page.getByTestId('logout-button').click();

    // 12-13. Owner Login & Dashboard
    await page.goto(`${baseUrl}/owner/login`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(SHOTS_DIR, '12_owner_login.png') });
    await page.getByTestId('fill-demo-credentials').click();
    await page.getByTestId('login-submit').click();
    await page.waitForURL('**/owner/dashboard');
    await wait(500);
    await page.screenshot({ path: path.join(SHOTS_DIR, '13_owner_dashboard.png') });

    await browser.close();
    console.log('Captured 16 application screenshots into screenshots/');
  } finally {
    if (process.platform === 'win32' && server.pid) {
      try {
        execSync(`taskkill /PID ${server.pid} /T /F`, { stdio: 'ignore' });
      } catch {
        server.kill();
      }
    } else {
      server.kill();
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
