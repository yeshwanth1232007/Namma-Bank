# NOVA BANK — Online Banking Management System

> **Banking, Reimagined.** — Next-generation digital banking platform with four role-isolated portals, atomic idempotent fund transfers, PostgreSQL Row Level Security (RLS), and full dark/light fintech UI.

> **Simulation Notice:** This is an academic/hackathon simulated banking application using fictional user profiles and simulated INR balances. Do not connect real bank accounts or enter sensitive financial credentials.

---

## Key Features

- **Four Dedicated Role Portals**:
  - **Customer (`/customer/login`, `/customer/signup`, `/customer/dashboard`)**: Multi-account balances, interactive Recharts cashflow analytics, atomic idempotent money transfers with confirmation modal, beneficiary management, transaction search & filtering, downloadable PDF account statements, notification centre, profile editing, and support tickets.
  - **Employee (`/employee/login`, `/employee/dashboard`)**: Customer lookup, profile/account status viewing, live transaction monitoring, suspicious transaction flagging, and customer assistance ticket resolution. (No public registration.)
  - **Administrator (`/admin/login`, `/admin/dashboard`)**: Bank-wide metrics, customer & account freeze/activate controls, employee provisioning, suspicious transaction compliance queue, CSV reporting, broadcast notifications, and audit logs. (Cannot modify Owner permissions.)
  - **Bank Owner / Super Admin (`/owner/login`, `/owner/dashboard`)**: Executive liquidity & transaction volume analytics, administrator appointment & oversight, employee oversight, global audit logs, and system policy configuration.
- **Dark & Light Mode**: Midnight Navy + Deep Charcoal + Emerald/Teal dark mode and Soft White light mode persisted in `localStorage`.
- **Dual-Mode Backend Architecture**:
  - **Supabase Live Mode**: Full Supabase Auth, 12-table PostgreSQL schema (`database/schema.sql`), strict RLS (`database/rls_policies.sql`), atomic `execute_fund_transfer` RPC, and Deno Edge Functions (`supabase/functions/`).
  - **Local Demo Simulation Mode**: Automatically activates when valid Supabase credentials are absent. Set `VITE_ENABLE_DEMO_MODE=true` to force offline simulation even when Supabase credentials are configured. Demo data is stored in browser `localStorage`.

---

## Technology Stack

- **Frontend**: React 18, Vite 6, JavaScript, Tailwind CSS, Lucide React, Recharts, React Router v6, jsPDF + AutoTable
- **Backend & Database**: Supabase Auth, PostgreSQL, Row Level Security (RLS), Supabase Edge Functions
- **Testing**: Vitest, React Testing Library, Playwright (Chromium)

---

## Project Structure

```text
Banking-Management-System/
├── database/
│   ├── schema.sql           # 12 tables, constraints, triggers, execute_fund_transfer RPC
│   ├── rls_policies.sql     # Strict least-privilege RLS policies
│   ├── seed.sql             # Fictional demonstration data
│   └── er_diagram.mmd       # Mermaid Entity-Relationship diagram
├── supabase/functions/
│   ├── fund-transfer/       # Authenticated atomic transfer Edge Function
│   └── provision-staff/     # Server-side Employee/Admin provisioning Edge Function
├── src/
│   ├── components/          # NovaLogo, ThemeToggle, ConfirmDialog, SkeletonLoader
│   ├── contexts/            # AuthContext, ThemeContext, ToastContext
│   ├── layouts/             # Responsive DashboardLayout
│   ├── lib/                 # Supabase client configuration
│   ├── pages/               # Landing, Auth, Customer, Employee, Admin, Owner
│   ├── routes/              # ProtectedRoute (403 & auth redirects)
│   ├── services/            # authService, bankingService, demoStore
│   ├── styles/              # Tailwind CSS theme tokens
│   └── utils/               # Currency/date formatters & PDF statement generator
├── tests/
│   ├── unit/                # Vitest unit tests
│   ├── integration/         # React Testing Library RBAC & dashboard tests
│   └── e2e/                 # Playwright end-to-end tests
├── documentation/           # Test_Cases.xlsx, PDF reports & presentation guide
├── screenshots/             # Genuine Playwright application captures
├── .env.example
└── package.json
```

---

## Installation & Running Locally

### 1. Install Dependencies
```bash
cd Banking-Management-System
npm install
```

### 2. Configure Environment (Optional for Demo Mode, Required for Live Supabase)
Copy `.env.example` to `.env`:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key
VITE_ENABLE_DEMO_MODE=false
```

### 3. Configure Supabase Database (For Live Cloud Mode)
1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, execute `database/schema.sql`, then `database/rls_policies.sql`.
3. For an existing installation that already ran the earlier schema, apply `supabase/migrations/20261210_customer_account_type.sql` once to update the customer signup trigger.
4. To create the first Bank Owner, create and verify that user's login under Supabase Authentication, replace the email placeholder in `database/bootstrap_owner.sql`, then run that script in the SQL Editor. Owner and Admin roles are intentionally excluded from public self-registration.
5. Optionally create auth users matching `database/seed.sql` and run `database/seed.sql`.
6. Deploy Edge Functions (`supabase functions deploy fund-transfer` and `supabase functions deploy provision-staff`) with `SUPABASE_SERVICE_ROLE_KEY` set as a Supabase secret (never in `.env` frontend variables).

### 4. Start Development Server
```bash
npm run dev
```
Open `http://localhost:5173`.

---

## Customer Account Types

Customer registration offers Savings, Current, Salary, and Fixed Deposit. The selected type is written to the new account in local demo mode and passed as validated Auth metadata to the Supabase signup trigger.

## Demo Credentials (Local Demo Mode Only)

When Supabase is not configured, the login pages offer an **Auto-Fill** button with these fictional demo accounts:

| Role | Portal URL | Demo Email | Demo Password |
| :--- | :--- | :--- | :--- |
| Customer | `/customer/login` | `arjun.mehta@novabank.demo` | `NovaCust@2026` |
| Employee | `/employee/login` | `employee@novabank.demo` | `NovaEmp@2026` |
| Admin | `/admin/login` | `admin@novabank.demo` | `NovaAdmin@2026` |
| Owner | `/owner/login` | `owner@novabank.demo` | `NovaOwner@2026` |

---

## Automated Testing

```bash
# Unit & Integration Tests (Vitest + React Testing Library)
npm run test

# Coverage Report
npm run test:coverage

# End-to-End Browser Tests (Playwright)
npm run test:e2e
```

---

## Team & GitHub Collaboration

- **Repository**: `https://github.com/YUKTA2907/Banking-Management-System`
- **Team Members**:
  1. **Yukta** (`YUKTA2907`) — Project integration, landing page, customer interface
  2. **Yeshwanth** (`yeshwanth1232007`) — Banking operations, employee interface, transfers
  3. **Shashank** (`Shashank-1221`) — Test cases, automated/manual testing, QA reports
  4. **Vinayak** (`pattarvinayak935-glitch`) — Database architecture, admin & owner portals, security & technical docs

---

## Future Enhancements

- Multi-factor authentication (TOTP / WebAuthn) for staff and high-value transfers
- Scheduled recurring transfers and standing instructions
- Real-time anomaly detection scoring on flagged transactions
#
