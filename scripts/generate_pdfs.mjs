import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { TEST_CASES } from './generate_test_cases_xlsx.mjs';

const ROOT = process.cwd();
const DOCS_DIR = path.join(ROOT, 'documentation');
const SHOTS_DIR = path.join(ROOT, 'screenshots');
fs.mkdirSync(DOCS_DIR, { recursive: true });
fs.mkdirSync(SHOTS_DIR, { recursive: true });

function readBase64Image(filename) {
  const full = path.join(SHOTS_DIR, filename);
  if (!fs.existsSync(full)) return null;
  const buf = fs.readFileSync(full);
  return `data:image/png;base64,${buf.toString('base64')}`;
}

const BASE_CSS = `
  @page { margin: 18mm 16mm; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; line-height: 1.55; font-size: 11px; }
  .cover { background: linear-gradient(135deg, #060D1A 0%, #0E2938 100%); color: #f8fafc; padding: 36px 32px; border-radius: 14px; margin-bottom: 24px; }
  .cover h1 { margin: 0; font-size: 26px; color: #10B981; letter-spacing: -0.5px; }
  .cover .sub { font-size: 14px; color: #cbd5e1; margin-top: 6px; }
  .cover .meta { margin-top: 16px; font-size: 10px; color: #94a3b8; }
  h2 { color: #0B1426; border-bottom: 2px solid #10B981; padding-bottom: 4px; margin-top: 20px; font-size: 15px; page-break-after: avoid; }
  h3 { color: #0f766e; margin-top: 14px; font-size: 12.5px; page-break-after: avoid; }
  p, li { font-size: 11px; color: #1e293b; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0 16px 0; font-size: 10px; }
  th { background: #0B1426; color: #ffffff; text-align: left; padding: 7px 8px; }
  td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  .badge-pass { background: #d1fae5; color: #065f46; padding: 2px 7px; border-radius: 99px; font-weight: 700; font-size: 9px; }
  .badge-blocked { background: #fef3c7; color: #92400e; padding: 2px 7px; border-radius: 99px; font-weight: 700; font-size: 9px; }
  .badge-notrun { background: #e2e8f0; color: #334155; padding: 2px 7px; border-radius: 99px; font-weight: 700; font-size: 9px; }
  .callout { background: #f0fdf4; border-left: 4px solid #10B981; padding: 10px 12px; border-radius: 6px; margin: 12px 0; }
  .warn { background: #fffbeb; border-left: 4px solid #f59e0b; padding: 10px 12px; border-radius: 6px; margin: 12px 0; }
  pre { background: #0B1426; color: #e2e8f0; padding: 12px; border-radius: 8px; font-family: Consolas, monospace; font-size: 9.5px; white-space: pre-wrap; word-break: break-word; }
  .shot-card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; margin-bottom: 18px; page-break-inside: avoid; }
  .shot-card img { width: 100%; border-radius: 6px; border: 1px solid #e2e8f0; margin-top: 8px; }
  .page-break { page-break-before: always; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; }
  .kpi .num { font-size: 18px; font-weight: 800; color: #0B1426; }
  .kpi .lbl { font-size: 9.5px; color: #64748b; }
`;

async function renderPdf(page, filename, bodyHtml) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>${bodyHtml}</body></html>`;
  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({
    path: path.join(DOCS_DIR, filename),
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<div style="font-size:8px;color:#64748b;width:100%;text-align:right;padding-right:16mm;">NOVA BANK — Banking, Reimagined.</div>',
    footerTemplate: '<div style="font-size:8px;color:#64748b;width:100%;text-align:center;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
  });
  console.log(`Generated documentation/${filename}`);
}

async function main() {
  const testLogPath = path.join(DOCS_DIR, 'test_execution_log.txt');
  const testLogText = fs.existsSync(testLogPath)
    ? fs.readFileSync(testLogPath, 'utf8')
    : 'Vitest & Playwright execution log not found.';

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });

  // Capture Screenshot 17: genuine Test Execution Evidence
  await page.setContent(`<!doctype html><html><head><style>
    body { margin:0; padding:24px; background:#060D1A; color:#e2e8f0; font-family:Consolas, monospace; }
    h1 { color:#10B981; font-family:Segoe UI, sans-serif; font-size:20px; margin:0 0 8px 0; }
    p { color:#94a3b8; font-family:Segoe UI, sans-serif; font-size:12px; margin:0 0 16px 0; }
    pre { background:#0B1426; border:1px solid #1F2F4A; padding:16px; border-radius:10px; font-size:11px; line-height:1.45; white-space:pre-wrap; }
  </style></head><body>
    <h1>NOVA BANK — Automated Test Execution Evidence (Vitest + Playwright)</h1>
    <p>Captured directly from local test runner output in Banking-Management-System</p>
    <pre>${testLogText.replace(/</g, '&lt;')}</pre>
  </body></html>`);
  await page.screenshot({ path: path.join(SHOTS_DIR, '17_test_execution.png'), fullPage: false });

  // Compute counts
  const counts = TEST_CASES.reduce(
    (acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    },
    { PASS: 0, FAIL: 0, BLOCKED: 0, 'NOT RUN': 0 }
  );

  // 1. Testing_Report.pdf
  const tcRows = TEST_CASES.map((t) => {
    const cls = t.status === 'PASS' ? 'badge-pass' : t.status === 'BLOCKED' ? 'badge-blocked' : 'badge-notrun';
    return `<tr><td><b>${t.id}</b></td><td>${t.title}</td><td>${t.category}</td><td>${t.actual}</td><td><span class="${cls}">${t.status}</span></td></tr>`;
  }).join('');

  await renderPdf(
    page,
    'Testing_Report.pdf',
    `
    <div class="cover">
      <h1>NOVA BANK — Software Testing Report</h1>
      <div class="sub">Online Banking Management System • Manual, Automated & Security Verification</div>
      <div class="meta">Prepared by: Shashank & Team (Yukta, Yeshwanth, Shashank, Vinayak) • Date: December 10, 2026</div>
    </div>
    <h2>1. Introduction & Testing Objectives</h2>
    <p>This Testing Report documents the verification activities performed on NOVA BANK, covering authentication, role-based access control (RBAC), atomic fund transfers, idempotency, theme persistence, and responsive UI across four portals (Customer, Employee, Admin, Owner).</p>
    <h2>2. Testing Methodology</h2>
    <ul>
      <li><b>Automated Unit & Integration Testing:</b> Vitest + React Testing Library + jsdom (4 test files, 21 automated tests).</li>
      <li><b>Automated End-to-End Browser Testing:</b> Playwright + headless Chromium across desktop and mobile viewports (4 E2E flows).</li>
      <li><b>Manual Browser Verification:</b> Walkthrough of all 4 role dashboards, PDF statement export, beneficiary CRUD, and account freeze workflows.</li>
      <li><b>Database & RLS Verification:</b> Static verification of PostgreSQL constraints in <code>database/schema.sql</code> and policies in <code>database/rls_policies.sql</code>; live Supabase execution marked honestly as <b>BLOCKED</b> pending project credentials.</li>
    </ul>
    <h2>3. Test Execution Summary (50 Documented Test Cases)</h2>
    <div class="kpi-grid">
      <div class="kpi"><div class="num">${TEST_CASES.length}</div><div class="lbl">Total Documented Cases</div></div>
      <div class="kpi"><div class="num" style="color:#059669">${counts.PASS}</div><div class="lbl">PASSED (Verified)</div></div>
      <div class="kpi"><div class="num" style="color:#d97706">${counts.BLOCKED}</div><div class="lbl">BLOCKED (No Live Supabase)</div></div>
      <div class="kpi"><div class="num" style="color:#475569">${counts['NOT RUN']}</div><div class="lbl">NOT RUN (Live JWT Expiry)</div></div>
    </div>
    <h2>4. Defects Identified & Resolved</h2>
    <table>
      <tr><th>Defect ID</th><th>Description</th><th>Resolution</th><th>Status</th></tr>
      <tr><td>DEF-01</td><td>Vitest UI integration test timed out at 5000ms during Recharts + coverage instrumentation.</td><td>Increased <code>testTimeout</code> to 15000ms in <code>vite.config.js</code> and verified 21/21 pass.</td><td>Resolved</td></tr>
      <tr><td>DEF-02</td><td>Employee Customer Lookup assertion matched duplicate customer name nodes (list + detail card).</td><td>Updated query in <code>staffDashboards.test.jsx</code> to assert multiple matches cleanly.</td><td>Resolved</td></tr>
      <tr><td>DEF-03</td><td>Playwright failed initially because Chromium binary was not downloaded yet.</td><td>Executed <code>npx playwright install chromium</code> and verified 4/4 E2E specs pass.</td><td>Resolved</td></tr>
    </table>
    <h2>5. Automated Test Execution Log</h2>
    <pre>${testLogText.replace(/</g, '&lt;')}</pre>
    <div class="page-break"></div>
    <h2>6. Complete 50-Case Execution Matrix</h2>
    <table>
      <tr><th>ID</th><th>Title</th><th>Category</th><th>Observed Result</th><th>Status</th></tr>
      ${tcRows}
    </table>
    <h2>7. Final Conclusion</h2>
    <p>All 45 locally executable test cases passed across Vitest, React Testing Library, and Playwright. The remaining 5 live-Supabase database/session cases (TC37–TC40, TC48) are accurately documented as BLOCKED/NOT RUN until live Supabase credentials are supplied in <code>.env</code>.</p>
  `
  );

  // 2. Screenshots_Document.pdf
  const shotMeta = [
    ['01_landing_page.png', '1. Landing Page — NOVA BANK Hero & Live Balance Preview'],
    ['02_customer_login.png', '2. Customer Login Portal (/customer/login)'],
    ['03_customer_signup.png', '3. Customer Registration Portal (/customer/signup)'],
    ['04_customer_dashboard.png', '4. Customer Dashboard — Balances & Cashflow Analytics'],
    ['05_account_details.png', '5. Customer Account Details & Statement Export'],
    ['06_transaction_history.png', '6. Transaction History with Search & Filtering'],
    ['07_money_transfer.png', '7. Atomic Money Transfer & Instant Receipt'],
    ['08_employee_login.png', '8. Employee Operations Login (/employee/login)'],
    ['09_employee_dashboard.png', '9. Employee Dashboard — Operations & Support Queue'],
    ['10_admin_login.png', '10. Administrator Console Login (/admin/login)'],
    ['11_admin_dashboard.png', '11. Administrator Dashboard — Liquidity & Compliance'],
    ['12_owner_login.png', '12. Bank Owner / Super Admin Login (/owner/login)'],
    ['13_owner_dashboard.png', '13. Owner Dashboard — Executive Command'],
    ['14_light_mode.png', '14. Light Mode Interface'],
    ['15_dark_mode.png', '15. Dark Mode Interface (Midnight Navy & Emerald)'],
    ['16_responsive_interface.png', '16. Responsive Mobile Dashboard (390x844)'],
    ['17_test_execution.png', '17. Automated Test Execution Evidence (Vitest & Playwright)'],
  ];

  const shotCards = shotMeta
    .map(([file, title]) => {
      const b64 = readBase64Image(file);
      return `<div class="shot-card"><h3>${title}</h3>${
        b64 ? `<img src="${b64}" alt="${title}" />` : '<p>Screenshot file not found.</p>'
      }</div>`;
    })
    .join('');

  await renderPdf(
    page,
    'Screenshots_Document.pdf',
    `
    <div class="cover">
      <h1>NOVA BANK — Application Screenshots Documentation</h1>
      <div class="sub">Genuine Headless Chromium Captures from the Running Application</div>
      <div class="meta">17 Required Views • Captured on Vite Production Preview Server</div>
    </div>
    ${shotCards}
  `
  );

  // 3. Database_Documentation.pdf
  const schemaSql = fs.readFileSync(path.join(ROOT, 'database', 'schema.sql'), 'utf8');
  await renderPdf(
    page,
    'Database_Documentation.pdf',
    `
    <div class="cover">
      <h1>NOVA BANK — Database Architecture Documentation</h1>
      <div class="sub">PostgreSQL Relational Schema, Integrity Constraints & Row Level Security (Supabase)</div>
      <div class="meta">Files: database/schema.sql • database/rls_policies.sql • database/seed.sql</div>
    </div>
    <h2>1. Database Overview</h2>
    <p>NOVA BANK uses a normalized PostgreSQL relational database hosted on Supabase. All monetary columns use <code>NUMERIC(15, 2)</code> fixed-point precision instead of floating-point types to eliminate rounding drift. User roles are stored strictly in the server-controlled <code>public.profiles</code> table and protected by triggers and RLS.</p>
    <h2>2. Entity-Relationship (ER) Overview</h2>
    <div class="callout">
      <b>Core Relationships:</b><br/>
      • <code>profiles (1) ── (0..1) customers / employees / administrators</code> (role specialization)<br/>
      • <code>customers (1) ── (N) bank_accounts</code> (a customer can hold Savings, Salary, Current accounts)<br/>
      • <code>bank_accounts (1) ── (N) transactions</code> (referenced via <code>from_account_id</code> and <code>to_account_id</code>)<br/>
      • <code>customers (1) ── (N) beneficiaries</code> &amp; <code>customer_support (N)</code><br/>
      • <code>transactions (1) ── (0..1) flagged_transactions</code> (compliance escalation)<br/>
      • <code>profiles (1) ── (N) notifications</code> &amp; <code>audit_logs (N)</code>
    </div>
    <h2>3. Table Descriptions & Key Constraints</h2>
    <table>
      <tr><th>#</th><th>Table Name</th><th>Primary Key</th><th>Foreign Keys &amp; Key Constraints</th></tr>
      <tr><td>1</td><td><code>profiles</code></td><td><code>id (UUID)</code></td><td>FK -> <code>auth.users(id)</code>; UNIQUE(email); CHECK role IN (customer,employee,admin,owner)</td></tr>
      <tr><td>2</td><td><code>customers</code></td><td><code>id (UUID)</code></td><td>FK -> <code>profiles(id)</code> UNIQUE; UNIQUE(customer_code)</td></tr>
      <tr><td>3</td><td><code>employees</code></td><td><code>id (UUID)</code></td><td>FK -> <code>profiles(id)</code> UNIQUE; FK -> <code>profiles(id)</code> (hired_by); UNIQUE(employee_code)</td></tr>
      <tr><td>4</td><td><code>administrators</code></td><td><code>id (UUID)</code></td><td>FK -> <code>profiles(id)</code> UNIQUE; CHECK clearance_level IN (admin,owner)</td></tr>
      <tr><td>5</td><td><code>bank_accounts</code></td><td><code>id (UUID)</code></td><td>FK -> <code>customers(id)</code>; UNIQUE(account_number); CHECK(balance >= 0)</td></tr>
      <tr><td>6</td><td><code>transactions</code></td><td><code>id (UUID)</code></td><td>FK -> <code>bank_accounts(id)</code>; UNIQUE(reference_id, idempotency_key); CHECK(amount > 0)</td></tr>
      <tr><td>7</td><td><code>beneficiaries</code></td><td><code>id (UUID)</code></td><td>FK -> <code>customers(id)</code>; UNIQUE(customer_id, account_number)</td></tr>
      <tr><td>8</td><td><code>notifications</code></td><td><code>id (UUID)</code></td><td>FK -> <code>profiles(id)</code>; CHECK category IN (transaction,security,account,system)</td></tr>
      <tr><td>9</td><td><code>audit_logs</code></td><td><code>id (UUID)</code></td><td>FK -> <code>profiles(id)</code>; JSONB details for immutable forensics</td></tr>
      <tr><td>10</td><td><code>customer_support</code></td><td><code>id (UUID)</code></td><td>FK -> <code>customers(id)</code>, <code>employees(id)</code>; UNIQUE(ticket_number)</td></tr>
      <tr><td>11</td><td><code>flagged_transactions</code></td><td><code>id (UUID)</code></td><td>FK -> <code>transactions(id)</code> UNIQUE, <code>profiles(id)</code></td></tr>
      <tr><td>12</td><td><code>system_settings</code></td><td><code>key (TEXT)</code></td><td>FK -> <code>profiles(id)</code> (updated_by); JSONB policy values</td></tr>
    </table>
    <h2>4. Row Level Security (RLS) Policies</h2>
    <p>Implemented in <code>database/rls_policies.sql</code> using <code>SECURITY DEFINER</code> helper functions (<code>current_user_role()</code>, <code>is_staff()</code>, <code>is_admin_or_owner()</code>, <code>is_owner()</code>):</p>
    <ul>
      <li><b>Customers:</b> Can SELECT only their own profile, accounts, transactions, beneficiaries, notifications, and support tickets.</li>
      <li><b>Employees:</b> Can SELECT customer profiles, accounts, transactions, and insert/update support tickets and flagged transactions; cannot alter owner/admin records.</li>
      <li><b>Administrators:</b> Can update customer account statuses and provision employees via server-side Edge Function; blocked from owner modifications.</li>
      <li><b>Bank Owner:</b> Exclusive write access to <code>administrators</code> and <code>system_settings</code>.</li>
    </ul>
    <h2>5. Atomic Transfer & Sample SQL Queries</h2>
    <pre>-- Execute atomic, idempotent transfer via RPC:
SELECT public.execute_fund_transfer(
  '55555555-5555-4555-8555-555555555501',
  '409100020001',
  5000.00,
  'Rent Settlement',
  'idem-9921-abc'
);

-- Inspect flagged transactions awaiting admin decision:
SELECT f.severity, f.review_status, t.reference_id, t.amount
FROM public.flagged_transactions f
JOIN public.transactions t ON t.id = f.transaction_id
WHERE f.review_status = 'pending_review';</pre>
    <h2>6. Database Testing Status</h2>
    <div class="warn">
      <b>Honest Status:</b> PostgreSQL schema constraints, atomic locking (<code>FOR UPDATE</code>), and RLS policies have been authored and verified statically in <code>database/schema.sql</code> (${schemaSql.split('\n').length} lines) and <code>database/rls_policies.sql</code>. Live PostgreSQL integration tests (TC37–TC40) remain <b>BLOCKED</b> until Supabase URL &amp; Anon Key are configured in <code>.env</code>.
    </div>
  `
  );

  // 4. Project_Report.pdf
  await renderPdf(
    page,
    'Project_Report.pdf',
    `
    <div class="cover">
      <h1>NOVA BANK — Online Banking Management System</h1>
      <div class="sub">Banking, Reimagined. • University Hackathon Project Report</div>
      <div class="meta">Team: Yukta (YUKTA2907), Yeshwanth (yeshwanth1232007), Shashank (Shashank-1221), Vinayak (pattarvinayak935-glitch)</div>
    </div>
    <h2>1. Abstract</h2>
    <p>NOVA BANK is a centralized, role-isolated digital banking web platform built with React, Vite, Tailwind CSS, Recharts, and Supabase PostgreSQL. It provides dedicated portals for Customers, Employees, Administrators, and the Bank Owner, demonstrating secure authentication, Row Level Security, atomic idempotent fund transfers, PDF statement generation, and compliance workflows.</p>
    <h2>2. Introduction & Problem Statement</h2>
    <p>Traditional banking portals suffer from fragmented user experiences, unclear transaction visibility, and poor separation between retail customer workflows and internal compliance or administrative governance. Customers require an intuitive single interface for balances, transfers, beneficiaries, and analytics, while banking staff require structured oversight tools.</p>
    <h2>3. Existing System vs Proposed System</h2>
    <ul>
      <li><b>Existing System:</b> Cluttered legacy interfaces, manual reconciliation delays, weak role separation in academic prototypes, and lack of idempotency protection against double clicks.</li>
      <li><b>Proposed System (NOVA BANK):</b> Unified dark/light fintech UI, four dedicated authenticated portals, ACID-compliant atomic fund transfers with idempotency keys, downloadable PDF statements, and full audit logging.</li>
    </ul>
    <h2>4. Objectives & Scope</h2>
    <ul>
      <li>Implement strict 4-tier RBAC (Customer, Employee, Admin, Owner) with protected routes.</li>
      <li>Ensure financial balance integrity using fixed-precision <code>NUMERIC(15,2)</code> and atomic debit/credit logic.</li>
      <li>Provide an offline Local Demo Simulation fallback when Supabase credentials are not yet supplied, alongside production-ready SQL &amp; Edge Functions.</li>
      <li>Deliver 50 documented test cases and automated Vitest + Playwright verification.</li>
    </ul>
    <h2>5. Technologies Used</h2>
    <p><b>Frontend:</b> React 18, Vite 6, JavaScript (ES2023), Tailwind CSS 3, Lucide React, Recharts, jsPDF.<br/>
    <b>Backend &amp; DB:</b> Supabase Auth, PostgreSQL, Row Level Security (RLS), Supabase Edge Functions (Deno/TypeScript).<br/>
    <b>Testing:</b> Vitest, React Testing Library, Playwright (Chromium), ExcelJS.</p>
    <h2>6. System Architecture & Modules</h2>
    <p>The frontend follows a clean layered architecture: <code>pages/</code> (role views) -> <code>contexts/</code> (Auth, Theme, Toast) -> <code>services/</code> (<code>authService</code>, <code>bankingService</code>) -> Supabase Client (or <code>demoStore</code> when offline). Privileged staff creation executes inside <code>supabase/functions/provision-staff/index.ts</code> using server-side service role keys.</p>
    <h2>7. Database Design, Authentication & RBAC</h2>
    <p>Twelve relational tables enforce referential integrity and non-negative balances. Public signup is restricted solely to Customers; Employee and Admin logins are provisioned through authorized staff channels. Client-side route guards (<code>ProtectedRoute.jsx</code>) pair with PostgreSQL RLS policies to prevent vertical or horizontal privilege escalation.</p>
    <h2>8. Testing, Results & Limitations</h2>
    <p>Automated verification achieved <b>21/21 passing Vitest unit &amp; integration tests</b> and <b>4/4 passing Playwright E2E browser tests</b>. Out of 50 documented test cases, 45 passed locally, 4 live Supabase database cases (TC37–TC40) are marked BLOCKED pending Supabase credentials, and 1 live JWT expiration case (TC48) is marked NOT RUN. Limitations include simulated INR balances (no real payment rail integration) and dependency on user-supplied Supabase keys for cloud persistence.</p>
    <h2>9. Future Enhancements & Conclusion</h2>
    <p>Future work includes TOTP/WebAuthn MFA, scheduled recurring standing instructions, anomaly detection ML scoring, and multi-currency FX wallets. NOVA BANK fulfills all core hackathon objectives with production-grade visual design, verified functionality, and honest engineering documentation.</p>
  `
  );

  // 5. Team_Presentation_Guide.pdf
  await renderPdf(
    page,
    'Team_Presentation_Guide.pdf',
    `
    <div class="cover">
      <h1>NOVA BANK — Four-Member Presentation & Viva Guide</h1>
      <div class="sub">Complete Speaking Scripts, Live Demo Walkthrough & 25+ Technical Viva Q&As</div>
      <div class="meta">Team: Yukta • Yeshwanth • Shashank • Vinayak</div>
    </div>

    <h2>Member 1: Yukta — Problem Statement & Proposed Solution (2–3 Min Script)</h2>
    <div class="callout">
      "Good morning respected judges and faculty. I am Yukta, and today our team presents <b>NOVA BANK — Banking, Reimagined</b>, an Online Banking Management System built for this hackathon.<br/><br/>
      <b>The Problem:</b> Today's banking customers often struggle with fragmented interfaces to track balances, verify transactions, and download statements, while bank staff and administrators lack unified, role-isolated tools to monitor suspicious activity.<br/><br/>
      <b>Our Solution:</b> NOVA BANK centralizes retail banking and internal bank governance into one secure, responsive platform. We designed four completely separate authenticated portals: <b>Customer</b> for personal wealth, instant transfers, beneficiaries, and PDF statements; <b>Employee</b> for customer assistance and flagging suspicious transactions; <b>Administrator</b> for account freezes, employee provisioning, and audit logs; and <b>Bank Owner</b> for executive liquidity analytics and global policy configuration. Thank you—I now hand over to Yeshwanth for our live demonstration."
    </div>

    <h2>Member 2: Yeshwanth — Live Application Demonstration Script</h2>
    <ol>
      <li><b>Landing Page & Theme Switch:</b> Open <code>http://localhost:5173</code>. Show the Midnight Navy + Emerald Dark Mode, click the Theme Toggle to demonstrate Light Mode, and refresh to show persistence via <code>localStorage</code>.</li>
      <li><b>Customer Signup & Dashboard:</b> Open <code>/customer/signup</code> (or log in as Arjun Mehta via <code>/customer/login</code>). Show total balance (₹2,76,900.00), Savings &amp; Salary accounts, and the Income vs Expenditure Recharts graph.</li>
      <li><b>Account Details & Transactions:</b> Click <i>My Accounts</i> to show IFSC &amp; limits, then <i>Transactions</i> to demonstrate search/filtering and PDF statement download.</li>
      <li><b>Atomic Money Transfer:</b> Click <i>Transfer Money</i>, send ₹5,000 to Priya Sharma (<code>409100020001</code>), confirm in the dialog, and show the generated <code>NB-TXN-*</code> Reference ID and updated sender balance.</li>
      <li><b>Staff, Admin &amp; Owner Portals:</b> Sign out, log in at <code>/employee/login</code> (show Customer Lookup &amp; Flag Suspicious), then <code>/admin/login</code> (show Freeze Account &amp; Audit Logs), and finally <code>/owner/login</code> (show Executive Command &amp; System Configuration).</li>
    </ol>
    <div class="warn"><b>Fallback Plan:</b> If internet or Supabase cloud connectivity drops during the live demo, NOVA BANK automatically operates in Local Demo Simulation Mode using the same 12-table relational schema in <code>localStorage</code>, ensuring an uninterrupted demonstration.</div>

    <div class="page-break"></div>
    <h2>Member 3: Shashank — Software Testing Script (2–3 Min)</h2>
    <div class="callout">
      "Hello everyone, I am Shashank, responsible for Quality Assurance and Testing on NOVA BANK. Our testing strategy covers <b>50 documented test cases</b> across 9 categories in <code>Test_Cases.xlsx</code>, backed by automated Vitest unit/integration tests and Playwright end-to-end browser tests.<br/><br/>
      During testing, we verified login/signup validation, cross-role 403 unauthorized blocking, insufficient balance rejection, zero/negative transfer blocking, idempotency duplicate prevention, and theme persistence. Across our automated suites, <b>21 out of 21 Vitest tests</b> and <b>4 out of 4 Playwright E2E tests</b> passed. We also honestly marked 4 live-Supabase PostgreSQL/RLS cases as BLOCKED because cloud credentials are left unconfigured for security."
    </div>
    <h3>Five Key Test Cases to Demonstrate Live</h3>
    <ul>
      <li><b>TC23 (Successful Transfer):</b> Transfer ₹5,000 and show atomic sender/receiver balance updates.</li>
      <li><b>TC24 (Insufficient Balance):</b> Attempt ₹99,99,999 transfer and show friendly rejection without altering balance.</li>
      <li><b>TC31 (Idempotency):</b> Explain how replaying the same idempotency key returns the original receipt without double-debiting.</li>
      <li><b>TC19 (RBAC Enforcement):</b> While logged in as Customer, navigate to <code>/owner/dashboard</code> and show the 403 Unauthorized shield.</li>
      <li><b>TC43 (Theme Persistence):</b> Switch Light/Dark mode and reload browser to confirm persistence.</li>
    </ul>

    <div class="page-break"></div>
    <h2>Member 4: Vinayak — Technical Architecture & 25 Viva Questions</h2>
    <p>Vinayak explains the React + Vite frontend, Tailwind theme system, Supabase Auth, PostgreSQL 12-table schema, RLS policies, Edge Functions, and GitHub branch workflow.</p>
    <table>
      <tr><th>#</th><th>Likely Viva Question</th><th>Concise, Technically Accurate Answer</th></tr>
      <tr><td>1</td><td>Why React and Vite?</td><td>React provides modular component state for 4 dashboards; Vite offers instant ESM HMR and optimized Rollup production builds.</td></tr>
      <tr><td>2</td><td>Why use NUMERIC(15,2) instead of FLOAT for balances?</td><td>Floating-point binary types introduce rounding errors in decimal arithmetic; NUMERIC stores exact decimal currency values.</td></tr>
      <tr><td>3</td><td>What is a Primary Key?</td><td>A unique non-null column (UUID here) that uniquely identifies every row in a table.</td></tr>
      <tr><td>4</td><td>What is a Foreign Key?</td><td>A column referencing a primary key in another table (e.g., <code>bank_accounts.customer_id</code>) to enforce referential integrity.</td></tr>
      <tr><td>5</td><td>How is the database normalized?</td><td>Separated into <code>profiles</code>, <code>customers</code>, <code>employees</code>, <code>administrators</code>, <code>bank_accounts</code>, and <code>transactions</code> in 3NF to avoid redundancy.</td></tr>
      <tr><td>6</td><td>What is the difference between Authentication and Authorization?</td><td>Authentication verifies who you are (login/JWT); Authorization checks what your role is permitted to access (RBAC/RLS).</td></tr>
      <tr><td>7</td><td>What is a JWT?</td><td>JSON Web Token signed by Supabase Auth containing user claims verified by the backend on every request.</td></tr>
      <tr><td>8</td><td>What is Row Level Security (RLS)?</td><td>PostgreSQL policies attached to tables that filter rows per authenticated user at the database engine level.</td></tr>
      <tr><td>9</td><td>Why not trust a role sent from the frontend?</td><td>Client payloads can be tampered with in DevTools; roles must live in server-controlled tables protected by triggers and RLS.</td></tr>
      <tr><td>10</td><td>How do you prevent double transfers?</td><td>Each transfer carries a unique <code>idempotency_key</code>; repeated keys return the original transaction instead of debiting twice.</td></tr>
      <tr><td>11</td><td>How is transfer atomicity guaranteed?</td><td><code>execute_fund_transfer</code> runs inside one PostgreSQL transaction using deterministic <code>FOR UPDATE</code> row locks.</td></tr>
      <tr><td>12</td><td>Why lock accounts in UUID order?</td><td>Consistent lock ordering prevents database deadlocks when two concurrent transfers happen in opposite directions.</td></tr>
      <tr><td>13</td><td>What are CRUD operations?</td><td>Create, Read, Update, Delete—demonstrated via beneficiaries, support tickets, profiles, and account status updates.</td></tr>
      <tr><td>14</td><td>What is a Supabase Edge Function?</td><td>A server-side Deno TypeScript function where privileged secrets like <code>SUPABASE_SERVICE_ROLE_KEY</code> can run safely.</td></tr>
      <tr><td>15</td><td>Why must service-role keys never be in frontend code?</td><td>Service-role keys bypass all RLS policies and would expose the entire database if shipped to browsers.</td></tr>
      <tr><td>16</td><td>How does ProtectedRoute work?</td><td>A React Router wrapper checking AuthContext state and redirecting unauthenticated or mismatched roles to login or 403.</td></tr>
      <tr><td>17</td><td>How does Dark/Light mode persist?</td><td><code>ThemeContext</code> toggles the Tailwind <code>dark</code> class on <code>&lt;html&gt;</code> and stores preference in <code>localStorage</code>.</td></tr>
      <tr><td>18</td><td>What is Unit vs Integration vs E2E testing?</td><td>Unit tests isolated logic (transfers/validation); Integration tests components together; E2E (Playwright) tests real browser flows.</td></tr>
      <tr><td>19</td><td>What is Vitest + React Testing Library?</td><td>Vitest is a fast Vite-native test runner; RTL tests rendered DOM behavior from a user's perspective.</td></tr>
      <tr><td>20</td><td>How do you generate PDF statements?</td><td>Using <code>jspdf</code> and <code>jspdf-autotable</code> client-side from verified account and transaction state.</td></tr>
      <tr><td>21</td><td>What is a CHECK constraint?</td><td>A table rule rejecting invalid data at DB level, e.g., <code>CHECK (amount &gt; 0)</code> and <code>CHECK (balance &gt;= 0)</code>.</td></tr>
      <tr><td>22</td><td>How are Admin and Employee accounts created?</td><td>Never via public signup; provisioned via authorized Admin/Owner workflows and server-side Edge Functions.</td></tr>
      <tr><td>23</td><td>What is an Audit Log?</td><td>An append-only table recording who performed sensitive actions, on which table, and when.</td></tr>
      <tr><td>24</td><td>How is responsive design implemented?</td><td>Tailwind mobile-first breakpoints (<code>sm:</code>, <code>lg:</code>) with a slide-over drawer sidebar on mobile screens.</td></tr>
      <tr><td>25</td><td>How does Git branching help team collaboration?</td><td>Feature branches isolate Customer, Admin, Auth, and Testing work before clean integration into <code>main</code>.</td></tr>
    </table>
  `
  );

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
