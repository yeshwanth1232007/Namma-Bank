# Namma Bank — SEE Demo Video Script

**Project:** Namma Bank / NOVA BANK (academic simulation)  
**Target duration:** 6–8 minutes  
**Important:** Use fictional demo accounts and balances only. Do not show real passwords, API keys, personal details or full account numbers.

## 1. Opening (30 seconds)
“Hello, this is Namma Bank, a simulated online banking management system. The goal is to demonstrate a role-based banking platform where customers can view accounts, make simulated transfers, and track transactions, while staff roles manage operations securely. No real money or real bank accounts are involved.”

## 2. Problem and solution (45 seconds)
Explain the inconvenience of disconnected banking workflows and introduce the platform's customer, employee, administrator and owner portals. Describe the shared Supabase/PostgreSQL backend and row-level security at a high level.

## 3. Customer onboarding (60 seconds)
Open the customer signup page. Register a new fictional customer with a test email. Show the generated customer dashboard and masked account number. Explain how authentication and customer records are stored in Supabase. If email confirmation is enabled, demonstrate the confirmation flow; if disabled for the demo, explain that SMTP is not required.

## 4. Two-customer transfer (90 seconds)
Open a second browser profile or device and sign in as a second fictional customer. Record both starting balances. From customer A, transfer a small test amount to customer B. Show the success reference, updated sender balance, updated receiver balance, and corresponding transaction history/notifications on both accounts. This section must only be recorded after the cross-device test actually passes.

## 5. Validation and safety (60 seconds)
Demonstrate invalid destination, self-transfer and insufficient-balance validation. Show that a rejected transfer does not change either balance. If available, show the idempotency retry test and explain that duplicate submissions should not debit twice.

## 6. Role-based portals (90 seconds)
Show the employee portal and its permitted operations, then the administrator portal and owner portal. Explain that public signup is customer-only and staff accounts must be provisioned through authorized administration. Do not reveal any privileged credentials.

## 7. Supporting features (60 seconds)
Show transaction filtering, statement export, notifications, beneficiary management and customer support. Show responsive layout on a mobile viewport.

## 8. Database and testing (45 seconds)
Show the Supabase tables and the completed test report. Mention only tests with recorded evidence and real outcomes. Clearly label any test that is not yet executed.

## 9. Closing (20 seconds)
“ Namma Bank demonstrates how a role-based digital banking workflow can be implemented using React, Supabase Auth, PostgreSQL, row-level security and atomic transfer logic. Thank you.”

## Recording checklist
- [ ] Record desktop walkthrough.
- [ ] Record mobile/responsive walkthrough.
- [ ] Capture two separate browser/device sessions.
- [ ] Capture before/after balances and transaction references.
- [ ] Capture test evidence.
- [ ] Blur personal email addresses and mask account numbers.
- [ ] Confirm no secrets or privileged credentials appear in the recording.
- [ ] Upload the final video to the public GitHub repository or a shareable project folder.
