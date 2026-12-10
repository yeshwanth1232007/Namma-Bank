-- Namma Bank 🤝 secure transaction PIN support.
-- Apply once in Supabase SQL Editor before using the updated frontend.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS transaction_pin_hash text,
  ADD COLUMN IF NOT EXISTS pin_failed_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pin_locked_until timestamptz;

-- Replace the signup trigger so the PIN is hashed server-side and removed from
-- auth metadata immediately. The raw PIN is never stored in profiles.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_customer_id uuid;
  v_account_id uuid;
  v_customer_code text;
  v_account_number text;
  v_full_name text;
  v_account_type text;
  v_pin text;
BEGIN
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(NEW.email, '@', 1));
  v_account_type := CASE
    WHEN NEW.raw_user_meta_data ->> 'account_type' IN ('Savings', 'Current', 'Salary', 'Fixed Deposit')
      THEN NEW.raw_user_meta_data ->> 'account_type'
    ELSE 'Savings'
  END;
  v_pin := NEW.raw_user_meta_data ->> 'transaction_pin';

  INSERT INTO public.profiles (id, full_name, email, phone, role, status, transaction_pin_hash)
  VALUES (
    NEW.id, v_full_name, NEW.email, NEW.raw_user_meta_data ->> 'phone',
    'customer', 'active',
    CASE WHEN v_pin ~ '^[0-9]{4,6}$' THEN crypt(v_pin, gen_salt('bf', 12)) ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  -- Remove raw PIN from auth.users metadata after hashing it.
  IF v_pin IS NOT NULL THEN
    UPDATE auth.users
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) - 'transaction_pin'
    WHERE id = NEW.id;
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.id AND role = 'customer') THEN
    v_customer_code := 'CUST-' || upper(substring(replace(NEW.id::text, '-', '') from 1 for 6));
    v_account_number := '4091' || lpad((floor(random() * 90000000 + 10000000))::bigint::text, 8, '0');

    INSERT INTO public.customers (profile_id, customer_code, city, kyc_status)
    VALUES (NEW.id, v_customer_code, COALESCE(NEW.raw_user_meta_data ->> 'city', 'Bengaluru'), 'verified')
    ON CONFLICT (profile_id) DO NOTHING
    RETURNING id INTO v_customer_id;

    IF v_customer_id IS NOT NULL THEN
      INSERT INTO public.bank_accounts (customer_id, account_number, account_type, balance, status)
      VALUES (v_customer_id, v_account_number, v_account_type, 15000.00, 'active')
      RETURNING id INTO v_account_id;

      INSERT INTO public.transactions (
        reference_id, to_account_id, transaction_type, amount, balance_after_receiver,
        description, category, status, initiated_by
      ) VALUES (
        'NB-OPEN-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 8)),
        v_account_id, 'credit', 15000.00, 15000.00,
        'Namma Bank 🤝 Welcome Onboarding Bonus (Simulated)',
        'Deposit', 'completed', NEW.id
      );

      INSERT INTO public.notifications (profile_id, title, message, category)
      VALUES (
        NEW.id, 'Welcome to Namma Bank 🤝',
        'Your ' || v_account_type || ' account ' || v_account_number || ' is active with a simulated ₹15,000.00 starter balance.',
        'account'
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_transaction_pin(p_pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hash text;
  v_attempts integer;
  v_locked_until timestamptz;
BEGIN
  IF auth.uid() IS NULL OR p_pin !~ '^[0-9]{4,6}$' THEN RETURN false; END IF;
  SELECT transaction_pin_hash, pin_failed_attempts, pin_locked_until
    INTO v_hash, v_attempts, v_locked_until
  FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
  IF v_hash IS NULL THEN RETURN false; END IF;
  IF v_locked_until IS NOT NULL AND v_locked_until > now() THEN RETURN false; END IF;

  IF crypt(p_pin, v_hash) = v_hash THEN
    UPDATE public.profiles SET pin_failed_attempts = 0, pin_locked_until = NULL WHERE id = auth.uid();
    RETURN true;
  END IF;

  v_attempts := COALESCE(v_attempts, 0) + 1;
  UPDATE public.profiles
    SET pin_failed_attempts = v_attempts,
        pin_locked_until = CASE WHEN v_attempts >= 5 THEN now() + interval '15 minutes' ELSE NULL END
  WHERE id = auth.uid();
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_transaction_pin(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_transaction_pin(text) TO authenticated;

-- The original transfer RPC is no longer directly callable by browser clients.
-- This wrapper checks the PIN and invokes it only after successful verification.
CREATE OR REPLACE FUNCTION public.execute_fund_transfer_with_pin(
  p_from_account_id uuid,
  p_to_account_number text,
  p_amount numeric,
  p_description text,
  p_idempotency_key text,
  p_transaction_pin text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('error', 'Please sign in again.');
  END IF;
  IF NOT public.verify_transaction_pin(p_transaction_pin) THEN
    RETURN jsonb_build_object('error', 'Incorrect PIN or PIN temporarily locked. Check your PIN and try again.');
  END IF;
  RETURN public.execute_fund_transfer(
    p_from_account_id, p_to_account_number, p_amount, p_description, p_idempotency_key
  );
END;
$$;

REVOKE ALL ON FUNCTION public.execute_fund_transfer(uuid, text, numeric, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.execute_fund_transfer(uuid, text, numeric, text, text) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.execute_fund_transfer_with_pin(uuid, text, numeric, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.execute_fund_transfer_with_pin(uuid, text, numeric, text, text, text) TO authenticated;
