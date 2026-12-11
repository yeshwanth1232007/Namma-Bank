# Namma Bank — SEE Release Validation Pack

> **Project type:** Academic banking simulation. All balances and transfers are fictional; do not use real financial credentials or real funds.
>
> **Release state:** Preview build succeeded on Vercel for branch `see/supabase-shared-backend`. This is not proof that the Supabase schema, authentication, or live cross-device transfers have passed. Database migration application and live-user smoke tests remain pending.

## 1. Required Supabase setup

Apply these in order in the Supabase SQL Editor, only after reviewing the existing project's schema and confirming that the tables do not contain incompatible custom changes:

1. `database/schema.sql`
2. `database/rls_policies.sql`
3. `supabase/migrations/20261210_repair_missing_customer_profiles.sql` (reinstalls the customer signup trigger and adds the customer-only profile recovery RPC)
4. `supabase/migrations/20261211_harden_atomic_fund_transfer.sql`

The app's current signup recovery path calls `ensure_customer_profile`; therefore migration 3 is required if that RPC is not already installed. The transfer UI calls `execute_fund_transfer`; migration 4 must be installed for the hardened RPC to be active.

Do not run a schema reset on a database containing real or needed data. Take a database backup first. The app is an academic simulation, not a real bank.

## 2. Supabase Auth and Vercel

- Supabase Site URL: `https://namma-bank.vercel.app`
- Add the production callback URL: `https://namma-bank.vercel.app/auth/confirmed`
- Add the exact active preview callback URL when testing email-confirmation flows, e.g. `https://namma-bank-402jgovl3-yeshu5.vercel.app/auth/confirmed`.
- Avoid broad wildcard redirects unless the Supabase dashboard explicitly supports and your team approves the pattern.
- For no-SMTP signup, email confirmation must be disabled in Supabase Auth. With confirmation enabled, users need a functioning email provider and must confirm before signing in.
- Vercel must have `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured for Production and Preview. Keep `VITE_ENABLE_DEMO_MODE=false` for the shared Supabase preview. Never expose a service-role key in a `VITE_*` variable.

## 3. Manual test cases

Record the actual result and evidence for every test. Do not mark a test Passed until it has been performed against the deployed preview and the Supabase database.

| ID | Test | Steps / expected result | Status |
|---|---|---|---|
| AUTH-01 | Customer signup | Create a new customer with valid details; one Auth user, profile, customer and account are created. | Not run |
| AUTH-02 | Duplicate signup | Reuse the same email; signup is rejected with a clear message and no duplicate account. | Not run |
| AUTH-03 | Password validation | Use a password shorter than 8 characters; validation blocks submission. | Not run |
| AUTH-04 | Customer login | Sign in using the newly created customer; customer dashboard opens. | Not run |
| AUTH-05 | Wrong password | Enter an incorrect password; access is denied without exposing sensitive details. | Not run |
| AUTH-06 | Role isolation | Customer credentials cannot enter employee, admin or owner portals. | Not run |
| AUTH-07 | Session persistence | Refresh the page; the authenticated session is restored. | Not run |
| AUTH-08 | Logout | Log out; protected routes redirect to login. | Not run |
| AUTH-09 | Confirmation callback | With confirmation enabled, confirm the email and return to the configured callback. | Not run |
| DATA-01 | Cloud persistence | Create an account on Device A; sign in on Device B and verify the same account data. | Not run |
| DATA-02 | Dashboard refresh | Change data in one session; the other session reflects it after refresh/polling. | Not run |
| XFER-01 | Valid transfer | Transfer a small amount from customer A to customer B; both balances change by the same amount. | Not run |
| XFER-02 | Transaction ledger | Verify one completed transfer row and matching reference in both customers' histories. | Not run |
| XFER-03 | Notifications | Verify debit and credit notifications for sender and receiver. | Not run |
| XFER-04 | Invalid destination | Enter an unknown account number; transfer is rejected and balances do not change. | Not run |
| XFER-05 | Self transfer | Transfer to the source account; operation is rejected. | Not run |
| XFER-06 | Insufficient balance | Attempt to transfer more than available balance; operation is rejected. | Not run |
| XFER-07 | Inactive source | Freeze the sender account and attempt a transfer; operation is rejected. | Not run |
| XFER-08 | Inactive destination | Freeze the receiver account and attempt a transfer; operation is rejected. | Not run |
| XFER-09 | Idempotency | Retry the same request with the same idempotency key; only one debit/credit pair exists. | Not run |
| XFER-10 | Concurrent transfer | Submit simultaneous transfers; balances remain consistent and no overdraft occurs. | Not run |
| XFER-11 | Ownership protection | Attempt RPC with another user's source account ID; operation is rejected. | Not run |
| XFER-12 | Transfer limit | Attempt an amount above the configured single-transfer limit; operation is rejected. | Not run |
| XFER-13 | Cross-device verification | Complete a transfer between two accounts logged in on separate browsers/devices; both see updated balances. | Not run |
| ROLE-01 | Employee portal | Authorized employee can view permitted customer/transaction data. | Not run |
| ROLE-02 | Admin portal | Authorized admin can perform permitted administration tasks. | Not run |
| ROLE-03 | Owner portal | Owner-only controls are unavailable to customer, employee and admin roles. | Not run |
| UX-01 | Responsive layout | Landing, login and dashboard render at desktop and mobile widths. | Not run |
| UX-02 | Empty/error states | Empty data and backend errors show understandable messages without crashing. | Not run |
| UX-03 | Statement export | Download a statement and verify the selected date range and transaction rows. | Not run |
| QA-01 | Production safety | Verify production is not switched to the candidate until all required tests pass. | Not run |

## 4. Evidence to capture

- Screenshot of successful signup and customer dashboard (mask email and account number).
- Supabase Auth user and corresponding profile/customer/account rows (mask identifiers).
- Two browser/device screenshots showing sender and receiver balances before and after a transfer.
- Matching transaction reference in both transaction histories.
- Test run output and the date, browser, device and deployment URL used.
- Mobile and desktop screenshots.
- Final Vercel production deployment URL and commit SHA.

## 5. Demo recording sequence

1. Introduce Namma Bank as a simulated banking management system and state that no real money is involved.
2. Show the landing page and customer, employee, admin and owner portals.
3. Register a fresh customer and show the generated account.
4. Sign in as a second customer in another browser/device.
5. Show balances, perform a small transfer, then show both updated balances and transaction histories.
6. Demonstrate validation using an invalid destination and insufficient balance.
7. Show notifications, statement export and support ticket workflow.
8. Demonstrate staff/admin/owner role separation using approved demo accounts.
9. Show the database tables and the test report. Do not expose API keys, passwords, personal email addresses or full account numbers.

## 6. Release gate

Do not merge or promote the candidate to production until:
- all four SQL steps have been applied and reviewed;
- AUTH-01, AUTH-04, DATA-01, XFER-01, XFER-09, XFER-10 and XFER-13 pass;
- the full manual/automated test suite has been run and failures resolved;
- staff-role provisioning and all RLS policies have been checked;
- the final production build is verified.

**Current verified evidence:** Vercel preview deployment for commit `11c2922a99293e003c01efb9a1e4ac8839658197` reached READY. No GitHub Actions test workflow runs were returned for this commit. Supabase SQL execution and real cross-device smoke tests have not been verified from this environment.
