-- =============================================================================
-- NOVA BANK: repair customer profiles missing for existing Supabase Auth users
--
-- Prerequisite: run database/schema.sql and database/rls_policies.sql first.
-- Apply this file once in Supabase Dashboard -> SQL Editor.
--
-- This reinstalls the signup trigger for future users and adds a narrowly
-- scoped recovery RPC. The RPC can only provision the currently authenticated,
-- email-confirmed user, and only as a customer. It cannot create staff roles.
-- =============================================================================

-- Keep the signup function aligned with the current customer account-type schema.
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
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'customer@example.invalid'), '@', 1)
  );
  IF char_length(trim(v_full_name)) < 2 THEN
    v_full_name := 'Customer ' || v_full_name;
  END IF;

  v_account_type := CASE
    WHEN NEW.raw_user_meta_data ->> 'account_type'
      IN ('Savings', 'Current', 'Salary', 'Fixed Deposit')
      THEN NEW.raw_user_meta_data ->> 'account_type'
    ELSE 'Savings'
  END;

  INSERT INTO public.profiles (id, full_name, email, phone, role, status)
  VALUES (
    NEW.id,
    v_full_name,
    lower(NEW.email),
    NEW.raw_user_meta_data ->> 'phone',
    'customer',
    'active'
  )
  ON CONFLICT (id) DO NOTHING;

  IF EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = NEW.id AND role = 'customer'
  ) THEN
    v_customer_code := 'CUST-' ||
      upper(substring(replace(NEW.id::text, '-', '') from 1 for 12));

    v_account_number := '4091' ||
      lpad((floor(random() * 90000000 + 10000000))::bigint::text, 8, '0');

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
        'NB-OPEN-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 12)),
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
        'Your ' || v_account_type || ' account ' || v_account_number ||
          ' is active with a simulated INR 15,000.00 starter balance.',
        'account'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Recreate the trigger explicitly. This also repairs installations where the
-- function was updated but the auth.users trigger was never installed.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Recovery RPC for a customer whose Auth identity exists but whose public
-- profile/customer/account rows were not provisioned at signup time.
CREATE OR REPLACE FUNCTION public.ensure_customer_profile()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_auth_user auth.users%ROWTYPE;
  v_full_name TEXT;
  v_email TEXT;
  v_phone TEXT;
  v_city TEXT;
  v_account_type TEXT;
  v_profile_role TEXT;
  v_customer_id UUID;
  v_account_id UUID;
  v_account_number TEXT;
  v_reference_id TEXT;
  v_created_profile_count INTEGER := 0;
  v_created_customer BOOLEAN := FALSE;
  v_created_account BOOLEAN := FALSE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT *
    INTO v_auth_user
    FROM auth.users
   WHERE id = v_user_id;

  IF NOT FOUND OR v_auth_user.email IS NULL THEN
    RAISE EXCEPTION 'Authenticated email account was not found.';
  END IF;

  IF v_auth_user.email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'Please confirm your email address before signing in.';
  END IF;

  v_email := lower(trim(v_auth_user.email));
  v_full_name := COALESCE(
    NULLIF(trim(v_auth_user.raw_user_meta_data ->> 'full_name'), ''),
    split_part(v_email, '@', 1)
  );
  IF char_length(trim(v_full_name)) < 2 THEN
    v_full_name := 'Customer ' || v_full_name;
  END IF;

  v_phone := NULLIF(trim(v_auth_user.raw_user_meta_data ->> 'phone'), '');
  v_city := COALESCE(
    NULLIF(trim(v_auth_user.raw_user_meta_data ->> 'city'), ''),
    'Bengaluru'
  );
  v_account_type := CASE
    WHEN v_auth_user.raw_user_meta_data ->> 'account_type'
      IN ('Savings', 'Current', 'Salary', 'Fixed Deposit')
      THEN v_auth_user.raw_user_meta_data ->> 'account_type'
    ELSE 'Savings'
  END;

  INSERT INTO public.profiles (id, full_name, email, phone, role, status)
  VALUES (v_user_id, v_full_name, v_email, v_phone, 'customer', 'active')
  ON CONFLICT (id) DO NOTHING;

  GET DIAGNOSTICS v_created_profile_count = ROW_COUNT;
  SELECT role
    INTO v_profile_role
    FROM public.profiles
   WHERE id = v_user_id;

  IF v_profile_role IS NULL THEN
    RAISE EXCEPTION 'Customer profile could not be created. Check the profiles table and database schema.';
  END IF;

  IF v_profile_role <> 'customer' THEN
    RAISE EXCEPTION 'This account is not a customer account and cannot be provisioned through customer sign-in.';
  END IF;

  INSERT INTO public.customers (profile_id, customer_code, city, kyc_status)
  VALUES (
    v_user_id,
    'CUST-' || upper(substring(replace(v_user_id::text, '-', '') from 1 for 12)),
    v_city,
    'verified'
  )
  ON CONFLICT (profile_id) DO NOTHING
  RETURNING id INTO v_customer_id;

  IF v_customer_id IS NULL THEN
    SELECT id
      INTO v_customer_id
      FROM public.customers
     WHERE profile_id = v_user_id;
  ELSE
    v_created_customer := TRUE;
  END IF;

  IF v_customer_id IS NULL THEN
    RAISE EXCEPTION 'Customer record could not be created.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.bank_accounts WHERE customer_id = v_customer_id
  ) THEN
    LOOP
      v_account_number := '4091' ||
        lpad((floor(random() * 90000000 + 10000000))::bigint::text, 8, '0');
      EXIT WHEN NOT EXISTS (
        SELECT 1 FROM public.bank_accounts WHERE account_number = v_account_number
      );
    END LOOP;

    INSERT INTO public.bank_accounts (
      customer_id, account_number, account_type, balance, currency, status
    )
    VALUES (
      v_customer_id, v_account_number, v_account_type, 15000.00, 'INR', 'active'
    )
    RETURNING id INTO v_account_id;

    v_created_account := TRUE;
    v_reference_id := 'NB-OPEN-' ||
      upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 12));

    INSERT INTO public.transactions (
      reference_id, to_account_id, transaction_type, amount,
      balance_after_receiver, description, category, status, initiated_by
    )
    VALUES (
      v_reference_id, v_account_id, 'credit', 15000.00,
      15000.00, 'NOVA BANK Welcome Onboarding Bonus (Simulated)',
      'Deposit', 'completed', v_user_id
    );

    INSERT INTO public.notifications (profile_id, title, message, category)
    VALUES (
      v_user_id,
      'Welcome to NOVA BANK',
      'Your ' || v_account_type || ' account ' || v_account_number ||
        ' has been provisioned with a simulated INR 15,000.00 starter balance.',
      'account'
    );
  END IF;

  RETURN jsonb_build_object(
    'profile_id', v_user_id,
    'customer_id', v_customer_id,
    'account_id', v_account_id,
    'created_profile', (v_created_profile_count = 1),
    'created_customer', v_created_customer,
    'created_account', v_created_account
  );
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_customer_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_customer_profile() TO authenticated;
