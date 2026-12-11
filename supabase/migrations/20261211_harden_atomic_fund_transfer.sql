-- =============================================================================
-- Namma Bank SEE release: harden shared, atomic fund transfers.
-- Apply after database/schema.sql and database/rls_policies.sql.
-- This replaces execute_fund_transfer with an ownership-first, idempotent RPC.
-- =============================================================================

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
  v_key TEXT := NULLIF(trim(p_idempotency_key), '');
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_from_account_id IS NULL THEN
    RAISE EXCEPTION 'Please select a source account.';
  END IF;

  IF v_key IS NOT NULL AND char_length(v_key) > 128 THEN
    RAISE EXCEPTION 'Invalid idempotency key.';
  END IF;

  v_clean_amount := round(p_amount::numeric, 2);
  IF v_clean_amount IS NULL OR v_clean_amount <= 0 THEN
    RAISE EXCEPTION 'Transfer amount must be greater than zero.';
  END IF;

  IF NULLIF(trim(p_to_account_number), '') IS NULL THEN
    RAISE EXCEPTION 'Destination account number is required.';
  END IF;

  -- Verify ownership BEFORE reading any transaction associated with a key.
  SELECT ba.*, c.profile_id AS owner_profile_id
    INTO v_sender
    FROM public.bank_accounts ba
    JOIN public.customers c ON c.id = ba.customer_id
   WHERE ba.id = p_from_account_id;

  IF NOT FOUND OR v_sender.owner_profile_id IS DISTINCT FROM v_caller_id THEN
    RAISE EXCEPTION 'Unauthorized: You do not own the source account.';
  END IF;

  -- Serialize requests using the same key, so simultaneous retries cannot debit twice.
  IF v_key IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(v_key, 0));

    SELECT *
      INTO v_existing_tx
      FROM public.transactions
     WHERE idempotency_key = v_key;

    IF FOUND THEN
      IF v_existing_tx.from_account_id IS DISTINCT FROM p_from_account_id THEN
        RAISE EXCEPTION 'This idempotency key has already been used for another source account.';
      END IF;

      RETURN jsonb_build_object(
        'duplicate', TRUE,
        'transaction_id', v_existing_tx.id,
        'reference_id', v_existing_tx.reference_id,
        'amount', v_existing_tx.amount,
        'status', v_existing_tx.status,
        'balance_after_sender', v_existing_tx.balance_after_sender,
        'balance_after_receiver', v_existing_tx.balance_after_receiver
      );
    END IF;
  END IF;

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

  -- Lock both rows in deterministic UUID order to prevent deadlocks.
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

  IF v_sender.id IS NULL OR v_sender.owner_profile_id IS DISTINCT FROM v_caller_id THEN
    RAISE EXCEPTION 'Unauthorized: You do not own the source account.';
  END IF;

  v_sender_profile_id := v_sender.owner_profile_id;
  v_receiver_profile_id := v_receiver.owner_profile_id;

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
  v_ref_id := 'NB-TXN-' || to_char(NOW(), 'YYYYMMDD') || '-' ||
    upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));

  UPDATE public.bank_accounts
     SET balance = v_new_sender_balance
   WHERE id = v_sender.id;

  UPDATE public.bank_accounts
     SET balance = v_new_receiver_balance
   WHERE id = v_receiver.id;

  INSERT INTO public.transactions (
    reference_id, idempotency_key, from_account_id, to_account_id,
    transaction_type, amount, balance_after_sender, balance_after_receiver,
    description, category, status, initiated_by
  ) VALUES (
    v_ref_id, v_key, v_sender.id, v_receiver.id,
    'transfer', v_clean_amount, v_new_sender_balance, v_new_receiver_balance,
    COALESCE(NULLIF(trim(p_description), ''), 'Fund Transfer'),
    'Transfer', 'completed', v_caller_id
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
    v_caller_id, 'customer', 'FUND_TRANSFER', 'transactions', v_tx_id::text,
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

REVOKE ALL ON FUNCTION public.execute_fund_transfer(UUID, TEXT, NUMERIC, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.execute_fund_transfer(UUID, TEXT, NUMERIC, TEXT, TEXT) TO authenticated;
