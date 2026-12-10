-- ==============================================================================
-- NOVA BANK — Fictional Demonstration Seed Data
-- File: database/seed.sql
-- Note: Create matching auth.users accounts in Supabase Auth (or run via
-- Supabase SQL Editor with auth.users inserts) before executing this seed.
-- All identities, account numbers, and balances below are 100% fictional.
-- ==============================================================================

-- Deterministic fictional UUIDs for demonstration
-- Owner:    11111111-1111-4111-8111-111111111101 (owner@novabank.demo)
-- Admin:    11111111-1111-4111-8111-111111111102 (admin@novabank.demo)
-- Employee: 11111111-1111-4111-8111-111111111103 (employee@novabank.demo)
-- Cust 1:   11111111-1111-4111-8111-111111111104 (arjun.mehta@novabank.demo)
-- Cust 2:   11111111-1111-4111-8111-111111111105 (priya.sharma@novabank.demo)
-- Cust 3:   11111111-1111-4111-8111-111111111106 (rohan.kapoor@novabank.demo)

-- Profiles (assumes corresponding auth.users rows exist in Supabase)
INSERT INTO public.profiles (id, full_name, email, phone, role, status, last_login_at)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'Vikramaditya Rao', 'owner@novabank.demo', '+91-98000-00001', 'owner', 'active', NOW() - INTERVAL '2 hours'),
  ('11111111-1111-4111-8111-111111111102', 'Ananya Deshmukh', 'admin@novabank.demo', '+91-98000-00002', 'admin', 'active', NOW() - INTERVAL '4 hours'),
  ('11111111-1111-4111-8111-111111111103', 'Karthik Nair', 'employee@novabank.demo', '+91-98000-00003', 'employee', 'active', NOW() - INTERVAL '1 hour'),
  ('11111111-1111-4111-8111-111111111104', 'Arjun Mehta', 'arjun.mehta@novabank.demo', '+91-98111-22334', 'customer', 'active', NOW() - INTERVAL '30 minutes'),
  ('11111111-1111-4111-8111-111111111105', 'Priya Sharma', 'priya.sharma@novabank.demo', '+91-98222-33445', 'customer', 'active', NOW() - INTERVAL '1 day'),
  ('11111111-1111-4111-8111-111111111106', 'Rohan Kapoor', 'rohan.kapoor@novabank.demo', '+91-98333-44556', 'customer', 'active', NOW() - INTERVAL '3 days')
ON CONFLICT (id) DO NOTHING;

-- Administrators & Owner
INSERT INTO public.administrators (id, profile_id, admin_code, clearance_level, assigned_region, appointed_by)
VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'OWN-001', 'owner', 'Global Headquarters', '11111111-1111-4111-8111-111111111101'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111102', 'ADM-101', 'admin', 'South & West Zone', '11111111-1111-4111-8111-111111111101')
ON CONFLICT (profile_id) DO NOTHING;

-- Employees
INSERT INTO public.employees (id, profile_id, employee_code, department, designation, branch_name, hired_by)
VALUES
  ('33333333-3333-4333-8333-333333333301', '11111111-1111-4111-8111-111111111103', 'EMP-2041', 'Retail & Compliance', 'Senior Operations Specialist', 'Bengaluru Indiranagar', '11111111-1111-4111-8111-111111111102')
ON CONFLICT (profile_id) DO NOTHING;

-- Customers
INSERT INTO public.customers (id, profile_id, customer_code, date_of_birth, address, city, kyc_status, pan_last4)
VALUES
  ('44444444-4444-4444-8444-444444444401', '11111111-1111-4111-8111-111111111104', 'CUST-884101', '1995-04-18', '42 Residency Road', 'Bengaluru', 'verified', '4821'),
  ('44444444-4444-4444-8444-444444444402', '11111111-1111-4111-8111-111111111105', 'CUST-884102', '1997-09-22', '18 Bandra West', 'Mumbai', 'verified', '9134'),
  ('44444444-4444-4444-8444-444444444403', '11111111-1111-4111-8111-111111111106', 'CUST-884103', '1992-11-05', '77 Connaught Place', 'New Delhi', 'verified', '6042')
ON CONFLICT (profile_id) DO NOTHING;

-- Bank Accounts (Customer 1 has multiple accounts: Savings + Salary)
INSERT INTO public.bank_accounts (id, customer_id, account_number, account_type, balance, currency, status, daily_transfer_limit)
VALUES
  ('55555555-5555-4555-8555-555555555501', '44444444-4444-4444-8444-444444444401', '409100010001', 'Savings', 184500.00, 'INR', 'active', 250000.00),
  ('55555555-5555-4555-8555-555555555502', '44444444-4444-4444-8444-444444444401', '409100010002', 'Salary', 92400.00, 'INR', 'active', 200000.00),
  ('55555555-5555-4555-8555-555555555503', '44444444-4444-4444-8444-444444444402', '409100020001', 'Savings', 246800.00, 'INR', 'active', 300000.00),
  ('55555555-5555-4555-8555-555555555504', '44444444-4444-4444-8444-444444444403', '409100030001', 'Current', 512000.00, 'INR', 'active', 500000.00)
ON CONFLICT (account_number) DO NOTHING;

-- Transactions
INSERT INTO public.transactions (id, reference_id, from_account_id, to_account_id, transaction_type, amount, balance_after_sender, balance_after_receiver, description, category, status, initiated_by, created_at)
VALUES
  ('66666666-6666-4666-8666-666666666601', 'NB-TXN-20261101-A101', NULL, '55555555-5555-4555-8555-555555555502', 'credit', 115000.00, NULL, 115000.00, 'Monthly Payroll Credit — TechNova Pvt Ltd', 'Salary', 'completed', '11111111-1111-4111-8111-111111111104', NOW() - INTERVAL '25 days'),
  ('66666666-6666-4666-8666-666666666602', 'NB-TXN-20261110-B204', '55555555-5555-4555-8555-555555555501', '55555555-5555-4555-8555-555555555503', 'transfer', 18500.00, 184500.00, 246800.00, 'Shared Apartment Rent Split', 'Housing', 'completed', '11111111-1111-4111-8111-111111111104', NOW() - INTERVAL '14 days'),
  ('66666666-6666-4666-8666-666666666603', 'NB-TXN-20261122-C309', '55555555-5555-4555-8555-555555555502', NULL, 'debit', 22600.00, 92400.00, NULL, 'Cloud Infrastructure & Workspace Bill', 'Utilities', 'completed', '11111111-1111-4111-8111-111111111104', NOW() - INTERVAL '7 days'),
  ('66666666-6666-4666-8666-666666666604', 'NB-TXN-20261202-D412', '55555555-5555-4555-8555-555555555504', '55555555-5555-4555-8555-555555555501', 'transfer', 64000.00, 512000.00, 184500.00, 'Consulting Retainer Settlement', 'Transfer', 'completed', '11111111-1111-4111-8111-111111111106', NOW() - INTERVAL '2 days')
ON CONFLICT (reference_id) DO NOTHING;

-- Beneficiaries
INSERT INTO public.beneficiaries (customer_id, beneficiary_name, account_number, bank_name, ifsc_code, nickname)
VALUES
  ('44444444-4444-4444-8444-444444444401', 'Priya Sharma', '409100020001', 'NOVA BANK', 'NOVA0001042', 'Priya Savings'),
  ('44444444-4444-4444-8444-444444444401', 'Rohan Kapoor', '409100030001', 'NOVA BANK', 'NOVA0001042', 'Rohan Current'),
  ('44444444-4444-4444-8444-444444444402', 'Arjun Mehta', '409100010001', 'NOVA BANK', 'NOVA0001042', 'Arjun Primary')
ON CONFLICT (customer_id, account_number) DO NOTHING;

-- Notifications
INSERT INTO public.notifications (profile_id, title, message, category, is_read)
VALUES
  ('11111111-1111-4111-8111-111111111104', 'Credit Alert: ₹64,000.00', 'Received ₹64,000.00 from account 409100030001 (Ref: NB-TXN-20261202-D412).', 'transaction', FALSE),
  ('11111111-1111-4111-8111-111111111104', 'Security Check Passed', 'Your NOVA Shield biometric & session verification is up to date.', 'security', TRUE),
  ('11111111-1111-4111-8111-111111111102', 'Compliance Review Pending', '1 transaction flagged by Operations awaits administrative review.', 'system', FALSE);

-- Customer Support Tickets
INSERT INTO public.customer_support (ticket_number, customer_id, assigned_employee_id, subject, description, priority, status)
VALUES
  ('SUP-2026-104', '44444444-4444-4444-8444-444444444401', '33333333-3333-4333-8333-333333333301', 'Increase Daily NEFT Transfer Limit', 'Requesting temporary increase from ₹2,50,000 to ₹4,00,000 for property deposit.', 'medium', 'in_progress'),
  ('SUP-2026-105', '44444444-4444-4444-8444-444444444402', '33333333-3333-4333-8333-333333333301', 'Verify KYC Address Update', 'Submitted updated utility bill for Bandra West residence.', 'low', 'resolved')
ON CONFLICT (ticket_number) DO NOTHING;

-- Flagged Transaction
INSERT INTO public.flagged_transactions (transaction_id, flagged_by, reason, severity, review_status)
VALUES
  ('66666666-6666-4666-8666-666666666604', '11111111-1111-4111-8111-111111111103', 'High-value cross-city corporate-to-retail transfer outside normal pattern', 'medium', 'pending_review')
ON CONFLICT (transaction_id) DO NOTHING;

-- Audit Logs
INSERT INTO public.audit_logs (actor_id, actor_role, action, target_table, target_id, details)
VALUES
  ('11111111-1111-4111-8111-111111111103', 'employee', 'FLAG_TRANSACTION', 'flagged_transactions', '66666666-6666-4666-8666-666666666604', '{"severity": "medium"}'::jsonb),
  ('11111111-1111-4111-8111-111111111102', 'admin', 'SYSTEM_HEALTH_CHECK', 'bank_accounts', 'all', '{"active_accounts": 4}'::jsonb),
  ('11111111-1111-4111-8111-111111111101', 'owner', 'UPDATE_SYSTEM_POLICY', 'system_settings', 'daily_transfer_cap', '{"limit_inr": 500000}'::jsonb);

-- System Settings
INSERT INTO public.system_settings (key, value, updated_by)
VALUES
  ('daily_transfer_cap', '{"default_inr": 250000, "max_inr": 1000000}'::jsonb, '11111111-1111-4111-8111-111111111101'),
  ('security_policy', '{"session_timeout_minutes": 30, "mfa_required_for_staff": true, "idempotency_window_hours": 24}'::jsonb, '11111111-1111-4111-8111-111111111101')
ON CONFLICT (key) DO NOTHING;
