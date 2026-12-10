// ==============================================================================
// NOVA BANK — Local Relational Demo Store (Fallback when Supabase .env is absent)
// Mirrors the exact 12-table PostgreSQL schema in database/schema.sql.
// Used ONLY when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not configured.
// ==============================================================================

const DB_KEY = 'novabank_demo_db_v1';
const SESSION_KEY = 'novabank_demo_session_v1';

export const DEMO_PASSWORDS = {
  'arjun.mehta@novabank.demo': 'NovaCust@2026',
  'priya.sharma@novabank.demo': 'NovaCust@2026',
  'rohan.kapoor@novabank.demo': 'NovaCust@2026',
  'employee@novabank.demo': 'NovaEmp@2026',
  'admin@novabank.demo': 'NovaAdmin@2026',
  'owner@novabank.demo': 'NovaOwner@2026',
};

export const DEMO_PORTAL_CREDENTIALS = {
  customer: { email: 'arjun.mehta@novabank.demo', password: DEMO_PASSWORDS['arjun.mehta@novabank.demo'], label: 'Arjun Mehta (Customer)' },
  employee: { email: 'employee@novabank.demo', password: DEMO_PASSWORDS['employee@novabank.demo'], label: 'Karthik Nair (Employee)' },
  admin: { email: 'admin@novabank.demo', password: DEMO_PASSWORDS['admin@novabank.demo'], label: 'Ananya Deshmukh (Admin)' },
  owner: { email: 'owner@novabank.demo', password: DEMO_PASSWORDS['owner@novabank.demo'], label: 'Vikramaditya Rao (Owner)' },
};

function buildInitialSeed() {
  const now = Date.now();
  const h = (hrs) => new Date(now - hrs * 3600 * 1000).toISOString();
  const d = (days) => new Date(now - days * 86400 * 1000).toISOString();

  return {
    passwords: { ...DEMO_PASSWORDS },
    transaction_pins: { 'arjun.mehta@novabank.demo': '1234', 'priya.sharma@novabank.demo': '1234', 'rohan.kapoor@novabank.demo': '1234' },
    profiles: [
      { id: '11111111-1111-4111-8111-111111111101', full_name: 'Vikramaditya Rao', email: 'owner@novabank.demo', phone: '+91-98000-00001', role: 'owner', status: 'active', last_login_at: h(2), created_at: d(120) },
      { id: '11111111-1111-4111-8111-111111111102', full_name: 'Ananya Deshmukh', email: 'admin@novabank.demo', phone: '+91-98000-00002', role: 'admin', status: 'active', last_login_at: h(4), created_at: d(90) },
      { id: '11111111-1111-4111-8111-111111111103', full_name: 'Karthik Nair', email: 'employee@novabank.demo', phone: '+91-98000-00003', role: 'employee', status: 'active', last_login_at: h(1), created_at: d(60) },
      { id: '11111111-1111-4111-8111-111111111104', full_name: 'Arjun Mehta', email: 'arjun.mehta@novabank.demo', phone: '+91-98111-22334', role: 'customer', status: 'active', last_login_at: h(0.5), created_at: d(45) },
      { id: '11111111-1111-4111-8111-111111111105', full_name: 'Priya Sharma', email: 'priya.sharma@novabank.demo', phone: '+91-98222-33445', role: 'customer', status: 'active', last_login_at: d(1), created_at: d(40) },
      { id: '11111111-1111-4111-8111-111111111106', full_name: 'Rohan Kapoor', email: 'rohan.kapoor@novabank.demo', phone: '+91-98333-44556', role: 'customer', status: 'active', last_login_at: d(3), created_at: d(35) },
    ],
    administrators: [
      { id: '22222222-2222-4222-8222-222222222201', profile_id: '11111111-1111-4111-8111-111111111101', admin_code: 'OWN-001', clearance_level: 'owner', assigned_region: 'Global Headquarters', appointed_by: '11111111-1111-4111-8111-111111111101', is_active: true, created_at: d(120) },
      { id: '22222222-2222-4222-8222-222222222202', profile_id: '11111111-1111-4111-8111-111111111102', admin_code: 'ADM-101', clearance_level: 'admin', assigned_region: 'South & West Zone', appointed_by: '11111111-1111-4111-8111-111111111101', is_active: true, created_at: d(90) },
    ],
    employees: [
      { id: '33333333-3333-4333-8333-333333333301', profile_id: '11111111-1111-4111-8111-111111111103', employee_code: 'EMP-2041', department: 'Retail & Compliance', designation: 'Senior Operations Specialist', branch_name: 'Bengaluru Indiranagar', hired_by: '11111111-1111-4111-8111-111111111102', is_active: true, created_at: d(60) },
    ],
    customers: [
      { id: '44444444-4444-4444-8444-444444444401', profile_id: '11111111-1111-4111-8111-111111111104', customer_code: 'CUST-884101', date_of_birth: '1995-04-18', address: '42 Residency Road', city: 'Bengaluru', kyc_status: 'verified', pan_last4: '4821', created_at: d(45) },
      { id: '44444444-4444-4444-8444-444444444402', profile_id: '11111111-1111-4111-8111-111111111105', customer_code: 'CUST-884102', date_of_birth: '1997-09-22', address: '18 Bandra West', city: 'Mumbai', kyc_status: 'verified', pan_last4: '9134', created_at: d(40) },
      { id: '44444444-4444-4444-8444-444444444403', profile_id: '11111111-1111-4111-8111-111111111106', customer_code: 'CUST-884103', date_of_birth: '1992-11-05', address: '77 Connaught Place', city: 'New Delhi', kyc_status: 'verified', pan_last4: '6042', created_at: d(35) },
    ],
    bank_accounts: [
      { id: '55555555-5555-4555-8555-555555555501', customer_id: '44444444-4444-4444-8444-444444444401', account_number: '409100010001', account_type: 'Savings', balance: 184500.0, currency: 'INR', status: 'active', ifsc_code: 'NOVA0001042', daily_transfer_limit: 250000.0, created_at: d(45) },
      { id: '55555555-5555-4555-8555-555555555502', customer_id: '44444444-4444-4444-8444-444444444401', account_number: '409100010002', account_type: 'Salary', balance: 92400.0, currency: 'INR', status: 'active', ifsc_code: 'NOVA0001042', daily_transfer_limit: 200000.0, created_at: d(45) },
      { id: '55555555-5555-4555-8555-555555555503', customer_id: '44444444-4444-4444-8444-444444444402', account_number: '409100020001', account_type: 'Savings', balance: 246800.0, currency: 'INR', status: 'active', ifsc_code: 'NOVA0001042', daily_transfer_limit: 300000.0, created_at: d(40) },
      { id: '55555555-5555-4555-8555-555555555504', customer_id: '44444444-4444-4444-8444-444444444403', account_number: '409100030001', account_type: 'Current', balance: 512000.0, currency: 'INR', status: 'active', ifsc_code: 'NOVA0001042', daily_transfer_limit: 500000.0, created_at: d(35) },
    ],
    transactions: [
      { id: '66666666-6666-4666-8666-666666666601', reference_id: 'NB-TXN-20261101-A101', idempotency_key: null, from_account_id: null, to_account_id: '55555555-5555-4555-8555-555555555502', transaction_type: 'credit', amount: 115000.0, balance_after_sender: null, balance_after_receiver: 115000.0, description: 'Monthly Payroll Credit — TechNova Pvt Ltd', category: 'Salary', status: 'completed', initiated_by: '11111111-1111-4111-8111-111111111104', created_at: d(25) },
      { id: '66666666-6666-4666-8666-666666666602', reference_id: 'NB-TXN-20261110-B204', idempotency_key: null, from_account_id: '55555555-5555-4555-8555-555555555501', to_account_id: '55555555-5555-4555-8555-555555555503', transaction_type: 'transfer', amount: 18500.0, balance_after_sender: 139000.0, balance_after_receiver: 246800.0, description: 'Shared Apartment Rent Split', category: 'Housing', status: 'completed', initiated_by: '11111111-1111-4111-8111-111111111104', created_at: d(14) },
      { id: '66666666-6666-4666-8666-666666666603', reference_id: 'NB-TXN-20261122-C309', idempotency_key: null, from_account_id: '55555555-5555-4555-8555-555555555502', to_account_id: null, transaction_type: 'debit', amount: 22600.0, balance_after_sender: 92400.0, balance_after_receiver: null, description: 'Cloud Infrastructure & Workspace Bill', category: 'Utilities', status: 'completed', initiated_by: '11111111-1111-4111-8111-111111111104', created_at: d(7) },
      { id: '66666666-6666-4666-8666-666666666605', reference_id: 'NB-TXN-20261128-E510', idempotency_key: null, from_account_id: '55555555-5555-4555-8555-555555555501', to_account_id: null, transaction_type: 'debit', amount: 18500.0, balance_after_sender: 120500.0, balance_after_receiver: null, description: 'SIP Mutual Fund Auto-Debit', category: 'Investment', status: 'completed', initiated_by: '11111111-1111-4111-8111-111111111104', created_at: d(4) },
      { id: '66666666-6666-4666-8666-666666666604', reference_id: 'NB-TXN-20261202-D412', idempotency_key: null, from_account_id: '55555555-5555-4555-8555-555555555504', to_account_id: '55555555-5555-4555-8555-555555555501', transaction_type: 'transfer', amount: 64000.0, balance_after_sender: 512000.0, balance_after_receiver: 184500.0, description: 'Consulting Retainer Settlement', category: 'Transfer', status: 'completed', initiated_by: '11111111-1111-4111-8111-111111111106', created_at: d(2) },
    ],
    beneficiaries: [
      { id: '77777777-7777-4777-8777-777777777701', customer_id: '44444444-4444-4444-8444-444444444401', beneficiary_name: 'Priya Sharma', account_number: '409100020001', bank_name: 'NOVA BANK', ifsc_code: 'NOVA0001042', nickname: 'Priya Savings', is_verified: true, created_at: d(20) },
      { id: '77777777-7777-4777-8777-777777777702', customer_id: '44444444-4444-4444-8444-444444444401', beneficiary_name: 'Rohan Kapoor', account_number: '409100030001', bank_name: 'NOVA BANK', ifsc_code: 'NOVA0001042', nickname: 'Rohan Current', is_verified: true, created_at: d(15) },
      { id: '77777777-7777-4777-8777-777777777703', customer_id: '44444444-4444-4444-8444-444444444402', beneficiary_name: 'Arjun Mehta', account_number: '409100010001', bank_name: 'NOVA BANK', ifsc_code: 'NOVA0001042', nickname: 'Arjun Primary', is_verified: true, created_at: d(18) },
    ],
    notifications: [
      { id: '88888888-8888-4888-8888-888888888801', profile_id: '11111111-1111-4111-8111-111111111104', title: 'Credit Alert: ₹64,000.00', message: 'Received ₹64,000.00 from account 409100030001 (Ref: NB-TXN-20261202-D412).', category: 'transaction', is_read: false, created_at: d(2) },
      { id: '88888888-8888-4888-8888-888888888802', profile_id: '11111111-1111-4111-8111-111111111104', title: 'Security Check Passed', message: 'Your NOVA Shield session verification is up to date.', category: 'security', is_read: true, created_at: d(5) },
      { id: '88888888-8888-4888-8888-888888888803', profile_id: '11111111-1111-4111-8111-111111111102', title: 'Compliance Review Pending', message: '1 transaction flagged by Operations awaits administrative review.', category: 'system', is_read: false, created_at: d(1) },
    ],
    customer_support: [
      { id: '99999999-9999-4999-8999-999999999901', ticket_number: 'SUP-2026-104', customer_id: '44444444-4444-4444-8444-444444444401', assigned_employee_id: '33333333-3333-4333-8333-333333333301', subject: 'Increase Daily NEFT Transfer Limit', description: 'Requesting temporary increase from ₹2,50,000 to ₹4,00,000 for property deposit.', priority: 'medium', status: 'in_progress', resolution_notes: 'Reviewing income proof.', created_at: d(3), updated_at: d(1) },
      { id: '99999999-9999-4999-8999-999999999902', ticket_number: 'SUP-2026-105', customer_id: '44444444-4444-4444-8444-444444444402', assigned_employee_id: '33333333-3333-4333-8333-333333333301', subject: 'Verify KYC Address Update', description: 'Submitted updated utility bill for Bandra West residence.', priority: 'low', status: 'resolved', resolution_notes: 'Address verified against utility document.', created_at: d(6), updated_at: d(4) },
    ],
    flagged_transactions: [
      { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01', transaction_id: '66666666-6666-4666-8666-666666666604', flagged_by: '11111111-1111-4111-8111-111111111103', reason: 'High-value cross-city corporate-to-retail transfer outside normal pattern', severity: 'medium', review_status: 'pending_review', reviewed_by: null, review_notes: null, created_at: d(1), updated_at: d(1) },
    ],
    audit_logs: [
      { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01', actor_id: '11111111-1111-4111-8111-111111111103', actor_role: 'employee', action: 'FLAG_TRANSACTION', target_table: 'flagged_transactions', target_id: '66666666-6666-4666-8666-666666666604', details: { severity: 'medium' }, created_at: d(1) },
      { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02', actor_id: '11111111-1111-4111-8111-111111111102', actor_role: 'admin', action: 'SYSTEM_HEALTH_CHECK', target_table: 'bank_accounts', target_id: 'all', details: { active_accounts: 4 }, created_at: h(12) },
      { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03', actor_id: '11111111-1111-4111-8111-111111111101', actor_role: 'owner', action: 'UPDATE_SYSTEM_POLICY', target_table: 'system_settings', target_id: 'daily_transfer_cap', details: { limit_inr: 500000 }, created_at: h(6) },
    ],
    system_settings: [
      { key: 'daily_transfer_cap', value: { default_inr: 250000, max_inr: 1000000 }, updated_at: d(5) },
      { key: 'security_policy', value: { session_timeout_minutes: 30, mfa_required_for_staff: true, idempotency_window_hours: 24 }, updated_at: d(5) },
    ],
  };
}

let memoryFallback = null;

export function readDemoDB() {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    if (memoryFallback) return memoryFallback;
  }
  const seed = buildInitialSeed();
  writeDemoDB(seed);
  return seed;
}

export function writeDemoDB(db) {
  memoryFallback = db;
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDemoDB() {
  const seed = buildInitialSeed();
  writeDemoDB(seed);
  clearDemoSession();
  return seed;
}

export function readDemoSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.expires_at && Date.now() > parsed.expires_at) {
      window.localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeDemoSession(profile) {
  const session = {
    user_id: profile.id,
    role: profile.role,
    email: profile.email,
    expires_at: Date.now() + 8 * 3600 * 1000,
  };
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
  return session;
}

export function clearDemoSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function makeId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
