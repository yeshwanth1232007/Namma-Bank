-- ==============================================================================
-- NOVA BANK — Online Banking Management System
-- PostgreSQL Database Schema (Supabase)
-- File: database/schema.sql
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- Utility trigger function for updated_at timestamps
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 1. PROFILES (Server-controlled identity & role table linked to auth.users)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'customer'
    CHECK (role IN ('customer', 'employee', 'admin', 'owner')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'locked')),
  avatar_url TEXT,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent non-service-role / non-owner direct role tampering
CREATE OR REPLACE FUNCTION public.prevent_unauthorized_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    -- Allow service_role (current_user = 'postgres' or jwt role = 'service_role')
    IF current_setting('request.jwt.claim.role', true) = 'service_role' THEN
      RETURN NEW;
    END IF;
    SELECT role INTO caller_role FROM public.profiles WHERE id = auth.uid();
    IF caller_role IS DISTINCT FROM 'owner' THEN
      RAISE EXCEPTION 'Unauthorized: Only the Bank Owner or server-side provisioning may modify user roles.';
    END IF;
    IF OLD.role = 'owner' THEN
      RAISE EXCEPTION 'Unauthorized: Owner role cannot be downgraded via client update.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_unauthorized_role_change();

-- ------------------------------------------------------------------------------
-- 2. CUSTOMERS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  customer_code TEXT NOT NULL UNIQUE,
  date_of_birth DATE,
  address TEXT,
  city TEXT,
  kyc_status TEXT NOT NULL DEFAULT 'verified'
    CHECK (kyc_status IN ('pending', 'verified', 'rejected')),
  pan_last4 TEXT CHECK (pan_last4 IS NULL OR char_length(pan_last4) = 4),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_profile_id ON public.customers(profile_id);

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. EMPLOYEES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  employee_code TEXT NOT NULL UNIQUE,
  department TEXT NOT NULL DEFAULT 'Retail Banking Operations',
  designation TEXT NOT NULL DEFAULT 'Operations Officer',
  branch_name TEXT NOT NULL DEFAULT 'Bengaluru Flagship Branch',
  hired_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_employees_profile_id ON public.employees(profile_id);

CREATE TRIGGER trg_employees_updated_at
  BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. ADMINISTRATORS (Covers Admin & Bank Owner governance records)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.administrators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  admin_code TEXT NOT NULL UNIQUE,
  clearance_level TEXT NOT NULL CHECK (clearance_level IN ('admin', 'owner')),
  assigned_region TEXT NOT NULL DEFAULT 'Pan-India Operations',
  appointed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_administrators_profile_id ON public.administrators(profile_id);

CREATE TRIGGER trg_administrators_updated_at
  BEFORE UPDATE ON public.administrators
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 5. BANK ACCOUNTS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  account_number TEXT NOT NULL UNIQUE,
  account_type TEXT NOT NULL
    CHECK (account_type IN ('Savings', 'Current', 'Salary', 'Fixed Deposit')),
  balance NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'frozen', 'closed')),
  ifsc_code TEXT NOT NULL DEFAULT 'NOVA0001042',
  daily_transfer_limit NUMERIC(15, 2) NOT NULL DEFAULT 250000.00 CHECK (daily_transfer_limit > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bank_accounts_customer_id ON public.bank_accounts(customer_id);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_account_number ON public.bank_accounts(account_number);

CREATE TRIGGER trg_bank_accounts_updated_at
  BEFORE UPDATE ON public.bank_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 6. TRANSACTIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  from_account_id UUID REFERENCES public.bank_accounts(id) ON DELETE RESTRICT,
  to_account_id UUID REFERENCES public.bank_accounts(id) ON DELETE RESTRICT,
  transaction_type TEXT NOT NULL
    CHECK (transaction_type IN ('transfer', 'credit', 'debit', 'deposit', 'withdrawal')),
  amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
  balance_after_sender NUMERIC(15, 2),
  balance_after_receiver NUMERIC(15, 2),
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Transfer',
  status TEXT NOT NULL DEFAULT 'completed'
    CHECK (status IN ('completed', 'pending', 'failed', 'reversed')),
  initiated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_transaction_accounts CHECK (from_account_id IS NOT NULL OR to_account_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_transactions_from_account ON public.transactions(from_account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_to_account ON public.transactions(to_account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON public.transactions(created_at DESC);

-- ------------------------------------------------------------------------------
-- 7. BENEFICIARIES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.beneficiaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  beneficiary_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  bank_name TEXT NOT NULL DEFAULT 'NOVA BANK',
  ifsc_code TEXT NOT NULL DEFAULT 'NOVA0001042',
  nickname TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_customer_beneficiary_account UNIQUE (customer_id, account_number)
);

CREATE INDEX IF NOT EXISTS idx_beneficiaries_customer_id ON public.beneficiaries(customer_id);

-- ------------------------------------------------------------------------------
-- 8. NOTIFICATIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'system'
    CHECK (category IN ('transaction', 'security', 'account', 'system')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_profile_id ON public.notifications(profile_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 9. AUDIT LOGS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);

-- ------------------------------------------------------------------------------
-- 10. CUSTOMER SUPPORT
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_support (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  assigned_employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('low', 'medium', 'high')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_support_customer_id ON public.customer_support(customer_id);

CREATE TRIGGER trg_customer_support_updated_at
  BEFORE UPDATE ON public.customer_support
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 11. FLAGGED TRANSACTIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.flagged_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL UNIQUE REFERENCES public.transactions(id) ON DELETE CASCADE,
  flagged_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium'
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  review_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (review_status IN ('pending_review', 'cleared', 'escalated', 'confirmed_fraud')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flagged_transactions_status ON public.flagged_transactions(review_status);

CREATE TRIGGER trg_flagged_transactions_updated_at
  BEFORE UPDATE ON public.flagged_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 12. SYSTEM CONFIGURATION (Owner Governance Settings)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- AUTOMATIC CUSTOMER SIGNUP TRIGGER (Hardcodes role = 'customer')
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id UUID;
  v_account_id UUID;
  v_customer_code TEXT;
  v_account_number TEXT;
  v_full_name TEXT;
  v_account_type TEXT;
  v_account_type TEXT;
BEGIN
  -- Always enforce 'customer' on public signup; never trust client metadata for role
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1));
  v_account_type := CASE
    WHEN NEW.raw_user_meta_data ->> 'account_type' IN ('Savings', 'Current', 'Salary', 'Fixed Deposit')
      THEN NEW.raw_user_meta_data ->> 'account_type'
    ELSE 'Savings'
  END;
  v_account_type := CASE
    WHEN NEW.raw_user_meta_data ->> 'account_type' IN ('Savings', 'Current', 'Salary', 'Fixed Deposit')
      THEN NEW.raw_user_meta_data ->> 'account_type'
    ELSE 'Savings'
  END;

  INSERT INTO public.profiles (id, full_name, email, phone, role, status)
  VALUES (
    NEW.id,
    v_full_name,
    NEW.email,
    NEW.raw_user_meta_data ->> 'phone',
    'customer',
    'active'
  )
  ON CONFLICT (id) DO NOTHING;

  -- Only provision customer + starter account if profile role is 'customer'
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.id AND role = 'customer') THEN
    v_customer_code := 'CUST-' || upper(substring(replace(NEW.id::text, '-', '') from 1 for 6));
    v_account_number := '4091' || lpad((floor(random() * 90000000 + 10000000))::bigint::text, 8, '0');

    INSERT INTO public.customers (profile_id, customer_code, city, kyc_status)
    VALUES (
      NEW.id,
      v_customer_code,
      COALESCE(NEW.raw_user_meta_data ->> 'city', 'Bengaluru'),
      'verified'
    )
    ON CONFLICT (profile_id) DO NOTHING
    RETURNING id INTO v_customer_id;

    IF v_customer_id IS NOT NULL THEN
      INSERT INTO public.bank_accounts (customer_id, account_number, account_type, balance, status)
      VALUES (v_customer_id, v_account_number, v_account_type, 15000.00, 'active')
      RETURNING id INTO v_account_id;

      INSERT INTO public.transactions (
        reference_id, to_account_id, transaction_type, amount,
        balance_after_receiver, description, category, status, initiated_by
      ) VALUES (
        'NB-OPEN-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 8)),
        v_account_id,
        'credit',
        15000.00,
        15000.00,
        'NOVA BANK Welcome Onboarding Bonus (Simulated)',
        'Deposit',
        'completed',
        NEW.id
      );

      INSERT INTO public.notifications (profile_id, title, message, category)
      VALUES (
        NEW.id,
        'Welcome to NOVA BANK',
        'Your ' || v_account_type || ' account ' || v_account_number || ' is active with a simulated ₹15,000.00 starter balance.',
        'account'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ==============================================================================
-- ATOMIC FUND TRANSFER RPC (Idempotent, row-locked, ACID compliant)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.execute_fund_transfer(
  p_from_account_id UUID,
  p_to_account_number TEXT,
  p_amount NUMERIC,
  p_description TEXT,
  p_idempotency_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_existing_tx RECORD;
  v_sender RECORD;
  v_receiver RECORD;
  v_sender_profile_id UUID;
  v_receiver_profile_id UUID;
  v_new_sender_balance NUMERIC(15, 2);
  v_new_receiver_balance NUMERIC(15, 2);
  v_ref_id TEXT;
  v_tx_id UUID;
  v_clean_amount NUMERIC(15, 2);
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  -- Check idempotency key first to prevent duplicate execution
  IF p_idempotency_key IS NOT NULL AND trim(p_idempotency_key) <> '' THEN
    SELECT * INTO v_existing_tx
    FROM public.transactions
    WHERE idempotency_key = trim(p_idempotency_key);

    IF FOUND THEN
      RETURN jsonb_build_object(
        'duplicate', TRUE,
        'transaction_id', v_existing_tx.id,
        'reference_id', v_existing_tx.reference_id,
        'amount', v_existing_tx.amount,
        'status', v_existing_tx.status,
        'balance_after_sender', v_existing_tx.balance_after_sender
      );
    END IF;
  END IF;

  v_clean_amount := round(p_amount::numeric, 2);
  IF v_clean_amount IS NULL OR v_clean_amount <= 0 THEN
    RAISE EXCEPTION 'Transfer amount must be greater than zero.';
  END IF;

  -- Lookup destination account id
  SELECT ba.*, c.profile_id AS owner_profile_id
  INTO v_receiver
  FROM public.bank_accounts ba
  JOIN public.customers c ON c.id = ba.customer_id
  WHERE ba.account_number = trim(p_to_account_number);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Destination account number not found.';
  END IF;

  IF v_receiver.id = p_from_account_id THEN
    RAISE EXCEPTION 'Cannot transfer funds to the same source account.';
  END IF;

  -- Lock accounts in deterministic UUID order to prevent deadlocks
  IF p_from_account_id < v_receiver.id THEN
    SELECT ba.*, c.profile_id AS owner_profile_id
    INTO v_sender
    FROM public.bank_accounts ba
    JOIN public.customers c ON c.id = ba.customer_id
    WHERE ba.id = p_from_account_id
    FOR UPDATE;

    SELECT ba.*, c.profile_id AS owner_profile_id
    INTO v_receiver
    FROM public.bank_accounts ba
    JOIN public.customers c ON c.id = ba.customer_id
    WHERE ba.id = v_receiver.id
    FOR UPDATE;
  ELSE
    SELECT ba.*, c.profile_id AS owner_profile_id
    INTO v_receiver
    FROM public.bank_accounts ba
    JOIN public.customers c ON c.id = ba.customer_id
    WHERE ba.id = v_receiver.id
    FOR UPDATE;

    SELECT ba.*, c.profile_id AS owner_profile_id
    INTO v_sender
    FROM public.bank_accounts ba
    JOIN public.customers c ON c.id = ba.customer_id
    WHERE ba.id = p_from_account_id
    FOR UPDATE;
  END IF;

  IF v_sender.id IS NULL THEN
    RAISE EXCEPTION 'Source account not found.';
  END IF;

  v_sender_profile_id := v_sender.owner_profile_id;
  v_receiver_profile_id := v_receiver.owner_profile_id;

  IF v_sender_profile_id IS DISTINCT FROM v_caller_id THEN
    RAISE EXCEPTION 'Unauthorized: You do not own the source account.';
  END IF;

  IF v_sender.status <> 'active' THEN
    RAISE EXCEPTION 'Source account is currently % and cannot send funds.', v_sender.status;
  END IF;

  IF v_receiver.status <> 'active' THEN
    RAISE EXCEPTION 'Destination account is currently % and cannot receive funds.', v_receiver.status;
  END IF;

  IF v_sender.balance < v_clean_amount THEN
    RAISE EXCEPTION 'Insufficient balance. Available: ₹%, Requested: ₹%', v_sender.balance, v_clean_amount;
  END IF;

  IF v_clean_amount > v_sender.daily_transfer_limit THEN
    RAISE EXCEPTION 'Transfer exceeds single-transaction limit of ₹%.', v_sender.daily_transfer_limit;
  END IF;

  v_new_sender_balance := v_sender.balance - v_clean_amount;
  v_new_receiver_balance := v_receiver.balance + v_clean_amount;
  v_ref_id := 'NB-TXN-' || to_char(NOW(), 'YYYYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));

  UPDATE public.bank_accounts
  SET balance = v_new_sender_balance
  WHERE id = v_sender.id;

  UPDATE public.bank_accounts
  SET balance = v_new_receiver_balance
  WHERE id = v_receiver.id;

  INSERT INTO public.transactions (
    reference_id,
    idempotency_key,
    from_account_id,
    to_account_id,
    transaction_type,
    amount,
    balance_after_sender,
    balance_after_receiver,
    description,
    category,
    status,
    initiated_by
  ) VALUES (
    v_ref_id,
    NULLIF(trim(p_idempotency_key), ''),
    v_sender.id,
    v_receiver.id,
    'transfer',
    v_clean_amount,
    v_new_sender_balance,
    v_new_receiver_balance,
    COALESCE(NULLIF(trim(p_description), ''), 'Fund Transfer'),
    'Transfer',
    'completed',
    v_caller_id
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.notifications (profile_id, title, message, category)
  VALUES
    (
      v_sender_profile_id,
      'Debit Alert: ₹' || v_clean_amount,
      'Transferred ₹' || v_clean_amount || ' to account ' || v_receiver.account_number || '. Ref: ' || v_ref_id,
      'transaction'
    ),
    (
      v_receiver_profile_id,
      'Credit Alert: ₹' || v_clean_amount,
      'Received ₹' || v_clean_amount || ' from account ' || v_sender.account_number || '. Ref: ' || v_ref_id,
      'transaction'
    );

  INSERT INTO public.audit_logs (actor_id, actor_role, action, target_table, target_id, details)
  VALUES (
    v_caller_id,
    'customer',
    'FUND_TRANSFER',
    'transactions',
    v_tx_id::text,
    jsonb_build_object(
      'reference_id', v_ref_id,
      'from_account', v_sender.account_number,
      'to_account', v_receiver.account_number,
      'amount', v_clean_amount
    )
  );

  RETURN jsonb_build_object(
    'duplicate', FALSE,
    'transaction_id', v_tx_id,
    'reference_id', v_ref_id,
    'amount', v_clean_amount,
    'status', 'completed',
    'balance_after_sender', v_new_sender_balance,
    'balance_after_receiver', v_new_receiver_balance
  );
END;
$$;
