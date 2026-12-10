-- ==============================================================================
-- NOVA BANK — Row Level Security (RLS) Policies
-- File: database/rls_policies.sql
-- Security principle: Never trust client-supplied role claims; read role from
-- server-controlled `public.profiles` via SECURITY DEFINER helper functions.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('employee', 'admin', 'owner'), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('admin', 'owner'), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'owner', FALSE);
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.administrators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beneficiaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_support ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flagged_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 1. PROFILES POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "profiles_select_own_or_staff" ON public.profiles
  FOR SELECT USING (
    id = auth.uid() OR public.is_staff()
  );

CREATE POLICY "profiles_update_own_safe" ON public.profiles
  FOR UPDATE USING (
    id = auth.uid() OR public.is_admin_or_owner()
  )
  WITH CHECK (
    (id = auth.uid() AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()))
    OR public.is_owner()
    OR (public.is_admin_or_owner() AND role IN ('customer', 'employee'))
  );

-- ------------------------------------------------------------------------------
-- 2. CUSTOMERS POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "customers_select_own_or_staff" ON public.customers
  FOR SELECT USING (
    profile_id = auth.uid() OR public.is_staff()
  );

CREATE POLICY "customers_update_own_or_admin" ON public.customers
  FOR UPDATE USING (
    profile_id = auth.uid() OR public.is_admin_or_owner()
  );

-- ------------------------------------------------------------------------------
-- 3. EMPLOYEES POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "employees_select_own_or_admin" ON public.employees
  FOR SELECT USING (
    profile_id = auth.uid() OR public.is_admin_or_owner()
  );

CREATE POLICY "employees_insert_admin_or_owner" ON public.employees
  FOR INSERT WITH CHECK (public.is_admin_or_owner());

CREATE POLICY "employees_update_admin_or_owner" ON public.employees
  FOR UPDATE USING (public.is_admin_or_owner());

-- ------------------------------------------------------------------------------
-- 4. ADMINISTRATORS POLICIES (Owner exclusive management)
-- ------------------------------------------------------------------------------
CREATE POLICY "administrators_select_self_or_owner" ON public.administrators
  FOR SELECT USING (
    profile_id = auth.uid() OR public.is_owner()
  );

CREATE POLICY "administrators_manage_owner_only" ON public.administrators
  FOR ALL USING (public.is_owner())
  WITH CHECK (public.is_owner());

-- ------------------------------------------------------------------------------
-- 5. BANK ACCOUNTS POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "bank_accounts_select_own_or_staff" ON public.bank_accounts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = bank_accounts.customer_id AND c.profile_id = auth.uid()
    )
    OR public.is_staff()
  );

CREATE POLICY "bank_accounts_update_admin_or_owner" ON public.bank_accounts
  FOR UPDATE USING (public.is_admin_or_owner());

-- ------------------------------------------------------------------------------
-- 6. TRANSACTIONS POLICIES (Immutable financial ledger; inserts via RPC)
-- ------------------------------------------------------------------------------
CREATE POLICY "transactions_select_own_or_staff" ON public.transactions
  FOR SELECT USING (
    public.is_staff()
    OR EXISTS (
      SELECT 1 FROM public.bank_accounts ba
      JOIN public.customers c ON c.id = ba.customer_id
      WHERE c.profile_id = auth.uid()
        AND (ba.id = transactions.from_account_id OR ba.id = transactions.to_account_id)
    )
  );

-- ------------------------------------------------------------------------------
-- 7. BENEFICIARIES POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "beneficiaries_own_crud" ON public.beneficiaries
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = beneficiaries.customer_id AND c.profile_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = beneficiaries.customer_id AND c.profile_id = auth.uid()
    )
  );

CREATE POLICY "beneficiaries_staff_select" ON public.beneficiaries
  FOR SELECT USING (public.is_staff());

-- ------------------------------------------------------------------------------
-- 8. NOTIFICATIONS POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "notifications_own_select_update" ON public.notifications
  FOR SELECT USING (profile_id = auth.uid() OR public.is_admin_or_owner());

CREATE POLICY "notifications_own_mark_read" ON public.notifications
  FOR UPDATE USING (profile_id = auth.uid());

CREATE POLICY "notifications_admin_insert" ON public.notifications
  FOR INSERT WITH CHECK (public.is_admin_or_owner());

-- ------------------------------------------------------------------------------
-- 9. AUDIT LOGS POLICIES (Append-only for authorized staff/system; read Admin/Owner)
-- ------------------------------------------------------------------------------
CREATE POLICY "audit_logs_select_admin_owner" ON public.audit_logs
  FOR SELECT USING (public.is_admin_or_owner());

CREATE POLICY "audit_logs_insert_authenticated" ON public.audit_logs
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND actor_id = auth.uid());

-- ------------------------------------------------------------------------------
-- 10. CUSTOMER SUPPORT POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "support_select_own_or_staff" ON public.customer_support
  FOR SELECT USING (
    public.is_staff()
    OR EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = customer_support.customer_id AND c.profile_id = auth.uid()
    )
  );

CREATE POLICY "support_insert_customer_or_staff" ON public.customer_support
  FOR INSERT WITH CHECK (
    public.is_staff()
    OR EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = customer_support.customer_id AND c.profile_id = auth.uid()
    )
  );

CREATE POLICY "support_update_staff" ON public.customer_support
  FOR UPDATE USING (public.is_staff());

-- ------------------------------------------------------------------------------
-- 11. FLAGGED TRANSACTIONS POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "flagged_tx_select_staff" ON public.flagged_transactions
  FOR SELECT USING (public.is_staff());

CREATE POLICY "flagged_tx_insert_staff" ON public.flagged_transactions
  FOR INSERT WITH CHECK (public.is_staff() AND flagged_by = auth.uid());

CREATE POLICY "flagged_tx_update_admin_owner" ON public.flagged_transactions
  FOR UPDATE USING (public.is_admin_or_owner());

-- ------------------------------------------------------------------------------
-- 12. SYSTEM SETTINGS POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "system_settings_select_staff" ON public.system_settings
  FOR SELECT USING (public.is_staff());

CREATE POLICY "system_settings_owner_write" ON public.system_settings
  FOR ALL USING (public.is_owner())
  WITH CHECK (public.is_owner());
