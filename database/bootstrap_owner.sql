-- ==============================================================================
-- Namma Bank: secure first Bank Owner bootstrap
--
-- Run this manually in the Supabase SQL Editor as a project owner.
-- First create the intended owner login in Supabase Authentication > Users.
-- Verify the email, then replace the example email below and run this script.
--
-- Do NOT expose an Owner/Administrator role selector on public signup.
-- This script promotes one pre-created Auth identity and refuses to replace
-- an already-established owner with a different identity.
-- ==============================================================================
DO $$
DECLARE
  v_owner_id UUID;
  v_owner_email TEXT := 'replace-with-your-owner-email@example.com';
  v_existing_owner UUID;
BEGIN
  SELECT id
    INTO v_owner_id
    FROM auth.users
   WHERE lower(email) = lower(v_owner_email);

  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION
      'No Supabase Auth user found for %. Create and verify this user first.',
      v_owner_email;
  END IF;

  SELECT id
    INTO v_existing_owner
    FROM public.profiles
   WHERE role = 'owner'
   LIMIT 1;

  IF v_existing_owner IS NOT NULL AND v_existing_owner <> v_owner_id THEN
    RAISE EXCEPTION
      'A different Bank Owner is already configured. Use the existing owner portal to appoint administrators.';
  END IF;

  -- The SQL Editor runs with trusted project-owner privileges. Mark this
  -- transaction as server-side for the role-protection trigger below.
  PERFORM set_config('request.jwt.claim.role', 'service_role', TRUE);

  UPDATE public.profiles
     SET role = 'owner',
         status = 'active'
   WHERE id = v_owner_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION
      'The profile trigger has not created a profile for %. Check the Auth trigger and schema.',
      v_owner_email;
  END IF;

  INSERT INTO public.administrators (
    profile_id,
    admin_code,
    clearance_level,
    assigned_region,
    appointed_by,
    is_active
  )
  VALUES (
    v_owner_id,
    'OWN-' || upper(substring(replace(v_owner_id::text, '-', '') from 1 for 8)),
    'owner',
    'Global Headquarters',
    v_owner_id,
    TRUE
  )
  ON CONFLICT (profile_id) DO UPDATE
    SET clearance_level = 'owner',
        assigned_region = 'Global Headquarters',
        appointed_by = EXCLUDED.appointed_by,
        is_active = TRUE;

  RAISE NOTICE 'Bank Owner bootstrapped for %. Sign in at /owner/login.', v_owner_email;
END;
$$;
