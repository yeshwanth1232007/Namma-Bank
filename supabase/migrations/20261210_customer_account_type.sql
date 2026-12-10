-- ==============================================================================
-- Namma Bank: selected customer account type migration
-- Apply once to an existing Supabase project after deployment of this change.
-- New public signups still receive the customer role only.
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
BEGIN
  -- Public self-registration can only create customer accounts.
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(NEW.email, '@', 1)
  );

  -- Never accept an unsupported account type from client metadata.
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
    NEW.email,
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
      upper(substring(replace(NEW.id::text, '-', '') from 1 for 6));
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
      INSERT INTO public.bank_accounts (
        customer_id, account_number, account_type, balance, status
      )
      VALUES (
        v_customer_id, v_account_number, v_account_type, 15000.00, 'active'
      )
      RETURNING id INTO v_account_id;

      INSERT INTO public.transactions (
        reference_id, to_account_id, transaction_type, amount,
        balance_after_receiver, description, category, status, initiated_by
      ) VALUES (
        'NB-OPEN-' ||
          upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 8)),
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
          ' is active with a simulated ₹15,000.00 starter balance.',
        'account'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
