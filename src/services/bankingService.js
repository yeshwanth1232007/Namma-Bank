import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { makeId, readDemoDB, writeDemoDB } from './demoStore';
import { isValidEmail } from '../utils/formatters';

function getCallerFromDemo(profileId) {
  const db = readDemoDB();
  const profile = db.profiles.find((p) => p.id === profileId);
  if (!profile) throw new Error('Authenticated user profile not found.');
  return { db, profile };
}

export const bankingService = {
  // ============================================================================
  // CUSTOMER WORKSPACE
  // ============================================================================
  async getCustomerWorkspace(profileId) {
    if (isSupabaseConfigured && supabase) {
      const { data: customer, error: custErr } = await supabase
        .from('customers')
        .select('*')
        .eq('profile_id', profileId)
        .single();
      if (custErr) throw custErr;

      const { data: accounts, error: acctErr } = await supabase
        .from('bank_accounts')
        .select('*')
        .eq('customer_id', customer.id)
        .order('created_at', { ascending: true });
      if (acctErr) throw acctErr;

      const accountIds = (accounts || []).map((a) => a.id);
      let transactions = [];
      if (accountIds.length > 0) {
        const orFilter = accountIds
          .flatMap((id) => [`from_account_id.eq.${id}`, `to_account_id.eq.${id}`])
          .join(',');
        const { data: txs, error: txErr } = await supabase
          .from('transactions')
          .select('*')
          .or(orFilter)
          .order('created_at', { ascending: false });
        if (txErr) throw txErr;
        transactions = txs || [];
      }

      const [benefRes, notifRes, supportRes] = await Promise.all([
        supabase.from('beneficiaries').select('*').eq('customer_id', customer.id).order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').eq('profile_id', profileId).order('created_at', { ascending: false }),
        supabase.from('customer_support').select('*').eq('customer_id', customer.id).order('created_at', { ascending: false }),
      ]);

      return {
        customer,
        accounts: accounts || [],
        transactions,
        beneficiaries: benefRes.data || [],
        notifications: notifRes.data || [],
        supportTickets: supportRes.data || [],
      };
    }

    const db = readDemoDB();
    const customer = db.customers.find((c) => c.profile_id === profileId);
    if (!customer) throw new Error('Customer record not found.');
    const accounts = db.bank_accounts.filter((a) => a.customer_id === customer.id);
    const accountIds = new Set(accounts.map((a) => a.id));
    const transactions = db.transactions
      .filter((tx) => accountIds.has(tx.from_account_id) || accountIds.has(tx.to_account_id))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map((tx) => {
        const fromAcct = db.bank_accounts.find((a) => a.id === tx.from_account_id);
        const toAcct = db.bank_accounts.find((a) => a.id === tx.to_account_id);
        return {
          ...tx,
          from_account_number: fromAcct?.account_number || null,
          to_account_number: toAcct?.account_number || null,
        };
      });

    return {
      customer,
      accounts,
      transactions,
      beneficiaries: db.beneficiaries.filter((b) => b.customer_id === customer.id),
      notifications: db.notifications
        .filter((n) => n.profile_id === profileId)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
      supportTickets: db.customer_support.filter((s) => s.customer_id === customer.id),
    };
  },

  async executeTransfer({ profileId, fromAccountId, toAccountNumber, amount, description, idempotencyKey, pin }) {
    const cleanTarget = String(toAccountNumber || '').trim();
    const numericAmount = Number(amount);

    if (!fromAccountId) throw new Error('Please select a source account.');
    if (!cleanTarget) throw new Error('Please select a beneficiary or enter a valid recipient account number.');
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      throw new Error('Transfer amount must be greater than zero.');
    }

    if (!/^\d{4,6}$/.test(String(pin || ''))) throw new Error('Enter your 4 to 6 digit transaction PIN.');

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('execute_fund_transfer_with_pin', {
        p_from_account_id: fromAccountId,
        p_to_account_number: cleanTarget,
        p_amount: Number(numericAmount.toFixed(2)),
        p_description: String(description || 'Online Fund Transfer').trim(),
        p_idempotency_key: idempotencyKey,
        p_transaction_pin: String(pin),
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      return data;
    }

    // Local Demo Mode atomic + idempotent transfer
    const { db, profile } = getCallerFromDemo(profileId);
    const expectedPin = db.transaction_pins?.[String(profile.email).toLowerCase()] || profile.transaction_pin;
    if (!expectedPin) throw new Error('Set a transaction PIN before making a transfer.');
    if (String(expectedPin) !== String(pin)) throw new Error('Incorrect transaction PIN.');
    if (profile.role !== 'customer') {
      throw new Error('Unauthorized: Only customer accounts can initiate customer transfers.');
    }

    if (idempotencyKey) {
      const existing = db.transactions.find((t) => t.idempotency_key === idempotencyKey);
      if (existing) {
        return {
          duplicate: true,
          transaction_id: existing.id,
          reference_id: existing.reference_id,
          amount: existing.amount,
          status: existing.status,
          balance_after_sender: existing.balance_after_sender,
        };
      }
    }

    const customer = db.customers.find((c) => c.profile_id === profileId);
    const sender = db.bank_accounts.find((a) => a.id === fromAccountId);
    if (!sender || sender.customer_id !== customer?.id) {
      throw new Error('Unauthorized: Source account does not belong to your customer profile.');
    }
    if (sender.status !== 'active') {
      throw new Error(`Source account is currently ${sender.status} and cannot send funds.`);
    }

    const receiver = db.bank_accounts.find((a) => a.account_number === cleanTarget);
    if (!receiver) {
      throw new Error('Invalid destination account: Account number not found in NOVA BANK.');
    }
    if (receiver.id === sender.id) {
      throw new Error('Cannot transfer funds to the same source account.');
    }
    if (receiver.status !== 'active') {
      throw new Error(`Destination account is currently ${receiver.status} and cannot receive funds.`);
    }

    const roundedAmount = Number(numericAmount.toFixed(2));
    if (Number(sender.balance) < roundedAmount) {
      throw new Error(
        `Insufficient balance. Available: ₹${Number(sender.balance).toFixed(2)}, Requested: ₹${roundedAmount.toFixed(2)}.`
      );
    }
    if (roundedAmount > Number(sender.daily_transfer_limit)) {
      throw new Error(`Transfer exceeds single-transaction limit of ₹${sender.daily_transfer_limit}.`);
    }

    // Atomic update of both balances
    const newSenderBalance = Number((Number(sender.balance) - roundedAmount).toFixed(2));
    const newReceiverBalance = Number((Number(receiver.balance) + roundedAmount).toFixed(2));
    sender.balance = newSenderBalance;
    receiver.balance = newReceiverBalance;

    const now = new Date().toISOString();
    const refId = `NB-TXN-${now.slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const txId = makeId('txn');

    db.transactions.unshift({
      id: txId,
      reference_id: refId,
      idempotency_key: idempotencyKey || null,
      from_account_id: sender.id,
      to_account_id: receiver.id,
      transaction_type: 'transfer',
      amount: roundedAmount,
      balance_after_sender: newSenderBalance,
      balance_after_receiver: newReceiverBalance,
      description: String(description || 'Online Fund Transfer').trim(),
      category: 'Transfer',
      status: 'completed',
      initiated_by: profileId,
      created_at: now,
    });

    const receiverCustomer = db.customers.find((c) => c.id === receiver.customer_id);
    db.notifications.unshift({
      id: makeId('notif'),
      profile_id: profileId,
      title: `Debit Alert: ₹${roundedAmount.toFixed(2)}`,
      message: `Transferred ₹${roundedAmount.toFixed(2)} to account ${receiver.account_number}. Ref: ${refId}`,
      category: 'transaction',
      is_read: false,
      created_at: now,
    });
    if (receiverCustomer) {
      db.notifications.unshift({
        id: makeId('notif'),
        profile_id: receiverCustomer.profile_id,
        title: `Credit Alert: ₹${roundedAmount.toFixed(2)}`,
        message: `Received ₹${roundedAmount.toFixed(2)} from account ${sender.account_number}. Ref: ${refId}`,
        category: 'transaction',
        is_read: false,
        created_at: now,
      });
    }

    db.audit_logs.unshift({
      id: makeId('aud'),
      actor_id: profileId,
      actor_role: 'customer',
      action: 'FUND_TRANSFER',
      target_table: 'transactions',
      target_id: txId,
      details: { reference_id: refId, from_account: sender.account_number, to_account: receiver.account_number, amount: roundedAmount },
      created_at: now,
    });

    writeDemoDB(db);
    return {
      duplicate: false,
      transaction_id: txId,
      reference_id: refId,
      amount: roundedAmount,
      status: 'completed',
      balance_after_sender: newSenderBalance,
      balance_after_receiver: newReceiverBalance,
    };
  },

  async addBeneficiary({ customerId, beneficiaryName, accountNumber, bankName, ifscCode, nickname }) {
    if (!beneficiaryName?.trim() || !accountNumber?.trim()) {
      throw new Error('Beneficiary name and account number are required.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('beneficiaries')
        .insert({
          customer_id: customerId,
          beneficiary_name: beneficiaryName.trim(),
          account_number: accountNumber.trim(),
          bank_name: bankName?.trim() || 'NOVA BANK',
          ifsc_code: ifscCode?.trim() || 'NOVA0001042',
          nickname: nickname?.trim() || null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const db = readDemoDB();
    const dup = db.beneficiaries.some(
      (b) => b.customer_id === customerId && b.account_number === accountNumber.trim()
    );
    if (dup) throw new Error('This account number is already saved in your beneficiaries.');

    const record = {
      id: makeId('ben'),
      customer_id: customerId,
      beneficiary_name: beneficiaryName.trim(),
      account_number: accountNumber.trim(),
      bank_name: bankName?.trim() || 'NOVA BANK',
      ifsc_code: ifscCode?.trim() || 'NOVA0001042',
      nickname: nickname?.trim() || null,
      is_verified: true,
      created_at: new Date().toISOString(),
    };
    db.beneficiaries.unshift(record);
    writeDemoDB(db);
    return record;
  },

  async deleteBeneficiary(beneficiaryId) {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('beneficiaries').delete().eq('id', beneficiaryId);
      if (error) throw new Error(error.message);
      return;
    }
    const db = readDemoDB();
    db.beneficiaries = db.beneficiaries.filter((b) => b.id !== beneficiaryId);
    writeDemoDB(db);
  },

  async markNotificationRead(notificationId) {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);
      if (error) throw new Error(error.message);
      return;
    }
    const db = readDemoDB();
    const item = db.notifications.find((n) => n.id === notificationId);
    if (item) item.is_read = true;
    writeDemoDB(db);
  },

  async updateCustomerProfile({ profileId, customerId, fullName, phone, address, city }) {
    if (!fullName?.trim()) throw new Error('Full Name cannot be empty.');
    if (isSupabaseConfigured && supabase) {
      await supabase.from('profiles').update({ full_name: fullName.trim(), phone: phone || null }).eq('id', profileId);
      await supabase.from('customers').update({ address: address || null, city: city || null }).eq('id', customerId);
      return;
    }
    const db = readDemoDB();
    const prof = db.profiles.find((p) => p.id === profileId);
    const cust = db.customers.find((c) => c.id === customerId);
    if (prof) {
      prof.full_name = fullName.trim();
      prof.phone = phone || '';
    }
    if (cust) {
      cust.address = address || '';
      cust.city = city || '';
    }
    writeDemoDB(db);
  },

  async createSupportTicket({ customerId, subject, description, priority }) {
    if (!subject?.trim() || !description?.trim()) {
      throw new Error('Subject and description are required.');
    }
    const ticketNumber = `SUP-2026-${Math.floor(100 + Math.random() * 899)}`;
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('customer_support')
        .insert({
          ticket_number: ticketNumber,
          customer_id: customerId,
          subject: subject.trim(),
          description: description.trim(),
          priority: priority || 'medium',
          status: 'open',
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    }
    const db = readDemoDB();
    const now = new Date().toISOString();
    const ticket = {
      id: makeId('sup'),
      ticket_number: ticketNumber,
      customer_id: customerId,
      assigned_employee_id: db.employees[0]?.id || null,
      subject: subject.trim(),
      description: description.trim(),
      priority: priority || 'medium',
      status: 'open',
      resolution_notes: null,
      created_at: now,
      updated_at: now,
    };
    db.customer_support.unshift(ticket);
    writeDemoDB(db);
    return ticket;
  },

  // ============================================================================
  // EMPLOYEE WORKSPACE
  // ============================================================================
  async getEmployeeWorkspace(profileId) {
    if (isSupabaseConfigured && supabase) {
      const [empRes, custRes, acctRes, txRes, supRes, flagRes] = await Promise.all([
        supabase.from('employees').select('*, profiles(*)').eq('profile_id', profileId).single(),
        supabase.from('customers').select('*, profiles(*)').order('created_at', { ascending: false }),
        supabase.from('bank_accounts').select('*'),
        supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(50),
        supabase.from('customer_support').select('*, customers(*, profiles(*))').order('created_at', { ascending: false }),
        supabase.from('flagged_transactions').select('*').order('created_at', { ascending: false }),
      ]);
      return {
        employee: empRes.data,
        customers: custRes.data || [],
        accounts: acctRes.data || [],
        transactions: txRes.data || [],
        supportTickets: supRes.data || [],
        flaggedTransactions: flagRes.data || [],
      };
    }

    const db = readDemoDB();
    const employee = db.employees.find((e) => e.profile_id === profileId);
    const customers = db.customers.map((c) => ({
      ...c,
      profiles: db.profiles.find((p) => p.id === c.profile_id),
      accounts: db.bank_accounts.filter((a) => a.customer_id === c.id),
    }));
    const transactions = db.transactions
      .slice()
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map((tx) => ({
        ...tx,
        from_account_number: db.bank_accounts.find((a) => a.id === tx.from_account_id)?.account_number || null,
        to_account_number: db.bank_accounts.find((a) => a.id === tx.to_account_id)?.account_number || null,
      }));
    const supportTickets = db.customer_support.map((s) => {
      const c = db.customers.find((cust) => cust.id === s.customer_id);
      const p = c ? db.profiles.find((prof) => prof.id === c.profile_id) : null;
      return { ...s, customer_name: p?.full_name || 'Customer', customer_code: c?.customer_code || '' };
    });

    return {
      employee,
      customers,
      accounts: db.bank_accounts,
      transactions,
      supportTickets,
      flaggedTransactions: db.flagged_transactions,
    };
  },

  async flagTransaction({ actorId, actorRole, transactionId, reason, severity }) {
    if (!['employee', 'admin', 'owner'].includes(actorRole)) {
      throw new Error('Unauthorized: Only bank staff may flag transactions.');
    }
    if (!reason?.trim()) throw new Error('Please provide a reason for flagging this transaction.');

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('flagged_transactions')
        .insert({
          transaction_id: transactionId,
          flagged_by: actorId,
          reason: reason.trim(),
          severity: severity || 'medium',
          review_status: 'pending_review',
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const db = readDemoDB();
    const existing = db.flagged_transactions.find((f) => f.transaction_id === transactionId);
    if (existing) throw new Error('This transaction has already been flagged for review.');

    const now = new Date().toISOString();
    const flag = {
      id: makeId('flag'),
      transaction_id: transactionId,
      flagged_by: actorId,
      reason: reason.trim(),
      severity: severity || 'medium',
      review_status: 'pending_review',
      reviewed_by: null,
      review_notes: null,
      created_at: now,
      updated_at: now,
    };
    db.flagged_transactions.unshift(flag);
    db.audit_logs.unshift({
      id: makeId('aud'),
      actor_id: actorId,
      actor_role: actorRole,
      action: 'FLAG_TRANSACTION',
      target_table: 'flagged_transactions',
      target_id: transactionId,
      details: { reason: reason.trim(), severity: severity || 'medium' },
      created_at: now,
    });
    writeDemoDB(db);
    return flag;
  },

  async updateSupportTicket({ actorId, actorRole, ticketId, status, resolutionNotes }) {
    if (!['employee', 'admin', 'owner'].includes(actorRole)) {
      throw new Error('Unauthorized operation.');
    }
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('customer_support')
        .update({ status, resolution_notes: resolutionNotes || null })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);
      return;
    }
    const db = readDemoDB();
    const ticket = db.customer_support.find((t) => t.id === ticketId);
    if (ticket) {
      ticket.status = status;
      ticket.resolution_notes = resolutionNotes || ticket.resolution_notes;
      ticket.updated_at = new Date().toISOString();
      db.audit_logs.unshift({
        id: makeId('aud'),
        actor_id: actorId,
        actor_role: actorRole,
        action: 'UPDATE_SUPPORT_TICKET',
        target_table: 'customer_support',
        target_id: ticketId,
        details: { status },
        created_at: new Date().toISOString(),
      });
      writeDemoDB(db);
    }
  },

  // ============================================================================
  // ADMIN & OWNER WORKSPACE
  // ============================================================================
  async getAdminWorkspace() {
    if (isSupabaseConfigured && supabase) {
      const [profRes, custRes, empRes, adminRes, acctRes, txRes, flagRes, auditRes, settingsRes] =
        await Promise.all([
          supabase.from('profiles').select('*').order('created_at', { ascending: false }),
          supabase.from('customers').select('*'),
          supabase.from('employees').select('*'),
          supabase.from('administrators').select('*'),
          supabase.from('bank_accounts').select('*'),
          supabase.from('transactions').select('*').order('created_at', { ascending: false }),
          supabase.from('flagged_transactions').select('*').order('created_at', { ascending: false }),
          supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(80),
          supabase.from('system_settings').select('*'),
        ]);
      return {
        profiles: profRes.data || [],
        customers: custRes.data || [],
        employees: empRes.data || [],
        administrators: adminRes.data || [],
        accounts: acctRes.data || [],
        transactions: txRes.data || [],
        flaggedTransactions: flagRes.data || [],
        auditLogs: auditRes.data || [],
        systemSettings: settingsRes.data || [],
      };
    }

    const db = readDemoDB();
    return {
      profiles: db.profiles,
      customers: db.customers.map((c) => ({
        ...c,
        profile: db.profiles.find((p) => p.id === c.profile_id),
        accounts: db.bank_accounts.filter((a) => a.customer_id === c.id),
      })),
      employees: db.employees.map((e) => ({
        ...e,
        profile: db.profiles.find((p) => p.id === e.profile_id),
      })),
      administrators: db.administrators.map((a) => ({
        ...a,
        profile: db.profiles.find((p) => p.id === a.profile_id),
      })),
      accounts: db.bank_accounts.map((a) => {
        const cust = db.customers.find((c) => c.id === a.customer_id);
        const prof = cust ? db.profiles.find((p) => p.id === cust.profile_id) : null;
        return { ...a, owner_name: prof?.full_name || 'Customer', customer_code: cust?.customer_code || '' };
      }),
      transactions: db.transactions.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
      flaggedTransactions: db.flagged_transactions,
      auditLogs: db.audit_logs.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
      systemSettings: db.system_settings,
    };
  },

  async updateAccountStatus({ actorId, actorRole, accountId, newStatus }) {
    if (!['admin', 'owner'].includes(actorRole)) {
      throw new Error('Unauthorized: Only Administrators or the Bank Owner may change account status.');
    }
    if (!['active', 'frozen', 'closed'].includes(newStatus)) {
      throw new Error('Invalid account status.');
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('bank_accounts').update({ status: newStatus }).eq('id', accountId);
      if (error) throw new Error(error.message);
      await supabase.from('audit_logs').insert({
        actor_id: actorId,
        actor_role: actorRole,
        action: `ACCOUNT_STATUS_${newStatus.toUpperCase()}`,
        target_table: 'bank_accounts',
        target_id: accountId,
        details: { new_status: newStatus },
      });
      return;
    }

    const db = readDemoDB();
    const acct = db.bank_accounts.find((a) => a.id === accountId);
    if (!acct) throw new Error('Bank account not found.');
    acct.status = newStatus;
    db.audit_logs.unshift({
      id: makeId('aud'),
      actor_id: actorId,
      actor_role: actorRole,
      action: `ACCOUNT_STATUS_${newStatus.toUpperCase()}`,
      target_table: 'bank_accounts',
      target_id: accountId,
      details: { account_number: acct.account_number, new_status: newStatus },
      created_at: new Date().toISOString(),
    });
    writeDemoDB(db);
  },

  async createEmployeeAccount({ actorId, actorRole, fullName, email, password, department, designation, branchName }) {
    if (!['admin', 'owner'].includes(actorRole)) {
      throw new Error('Unauthorized: Only Administrators or the Bank Owner can provision employees.');
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!fullName?.trim() || !isValidEmail(cleanEmail) || String(password || '').length < 8) {
      throw new Error('Valid full name, email, and password (min 8 chars) are required.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('provision-staff', {
        body: {
          targetRole: 'employee',
          fullName: fullName.trim(),
          email: cleanEmail,
          password,
          department,
          designation,
          branchName,
        },
      });
      if (error || data?.error) throw new Error(error?.message || data?.error);
      return data;
    }

    const db = readDemoDB();
    if (db.profiles.some((p) => p.email.toLowerCase() === cleanEmail)) {
      throw new Error('A user with this email already exists.');
    }
    const now = new Date().toISOString();
    const profileId = makeId('prof');
    const empCode = `EMP-${Math.floor(1000 + Math.random() * 8999)}`;

    db.passwords[cleanEmail] = password;
    db.profiles.push({
      id: profileId,
      full_name: fullName.trim(),
      email: cleanEmail,
      phone: '+91-98000-00099',
      role: 'employee',
      status: 'active',
      last_login_at: null,
      created_at: now,
    });
    const emp = {
      id: makeId('emp'),
      profile_id: profileId,
      employee_code: empCode,
      department: department || 'Retail Banking Operations',
      designation: designation || 'Banking Operations Officer',
      branch_name: branchName || 'Bengaluru Flagship',
      hired_by: actorId,
      is_active: true,
      created_at: now,
    };
    db.employees.push(emp);
    db.audit_logs.unshift({
      id: makeId('aud'),
      actor_id: actorId,
      actor_role: actorRole,
      action: 'PROVISION_EMPLOYEE',
      target_table: 'employees',
      target_id: emp.id,
      details: { email: cleanEmail, employee_code: empCode },
      created_at: now,
    });
    writeDemoDB(db);
    return emp;
  },

  async createAdministratorAccount({ actorId, actorRole, fullName, email, password, region }) {
    if (actorRole !== 'owner') {
      throw new Error('Forbidden: Only the Bank Owner can provision or modify Administrator accounts.');
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!fullName?.trim() || !isValidEmail(cleanEmail) || String(password || '').length < 8) {
      throw new Error('Valid full name, email, and password (min 8 chars) are required.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('provision-staff', {
        body: { targetRole: 'admin', fullName: fullName.trim(), email: cleanEmail, password, region },
      });
      if (error || data?.error) throw new Error(error?.message || data?.error);
      return data;
    }

    const db = readDemoDB();
    if (db.profiles.some((p) => p.email.toLowerCase() === cleanEmail)) {
      throw new Error('A user with this email already exists.');
    }
    const now = new Date().toISOString();
    const profileId = makeId('prof');
    const adminCode = `ADM-${Math.floor(100 + Math.random() * 899)}`;

    db.passwords[cleanEmail] = password;
    db.profiles.push({
      id: profileId,
      full_name: fullName.trim(),
      email: cleanEmail,
      phone: '+91-98000-00088',
      role: 'admin',
      status: 'active',
      last_login_at: null,
      created_at: now,
    });
    const adminRec = {
      id: makeId('adm'),
      profile_id: profileId,
      admin_code: adminCode,
      clearance_level: 'admin',
      assigned_region: region || 'Pan-India Operations',
      appointed_by: actorId,
      is_active: true,
      created_at: now,
    };
    db.administrators.push(adminRec);
    db.audit_logs.unshift({
      id: makeId('aud'),
      actor_id: actorId,
      actor_role: actorRole,
      action: 'PROVISION_ADMIN',
      target_table: 'administrators',
      target_id: adminRec.id,
      details: { email: cleanEmail, admin_code: adminCode },
      created_at: now,
    });
    writeDemoDB(db);
    return adminRec;
  },

  async reviewFlaggedTransaction({ actorId, actorRole, flagId, reviewStatus, reviewNotes }) {
    if (!['admin', 'owner'].includes(actorRole)) {
      throw new Error('Unauthorized: Only Admin or Owner may resolve flagged transactions.');
    }
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('flagged_transactions')
        .update({ review_status: reviewStatus, reviewed_by: actorId, review_notes: reviewNotes || null })
        .eq('id', flagId);
      if (error) throw new Error(error.message);
      return;
    }

    const db = readDemoDB();
    const item = db.flagged_transactions.find((f) => f.id === flagId);
    if (item) {
      item.review_status = reviewStatus;
      item.reviewed_by = actorId;
      item.review_notes = reviewNotes || '';
      item.updated_at = new Date().toISOString();
      db.audit_logs.unshift({
        id: makeId('aud'),
        actor_id: actorId,
        actor_role: actorRole,
        action: 'REVIEW_FLAGGED_TX',
        target_table: 'flagged_transactions',
        target_id: flagId,
        details: { review_status: reviewStatus },
        created_at: new Date().toISOString(),
      });
      writeDemoDB(db);
    }
  },

  async sendSystemNotification({ actorId, actorRole, targetProfileId, title, message, category }) {
    if (!['admin', 'owner'].includes(actorRole)) {
      throw new Error('Unauthorized: Only Admin or Owner may broadcast notifications.');
    }
    if (!title?.trim() || !message?.trim()) {
      throw new Error('Notification title and message are required.');
    }
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('notifications').insert({
        profile_id: targetProfileId,
        title: title.trim(),
        message: message.trim(),
        category: category || 'system',
      });
      if (error) throw new Error(error.message);
      return;
    }

    const db = readDemoDB();
    const now = new Date().toISOString();
    const targets =
      targetProfileId === 'all_customers'
        ? db.profiles.filter((p) => p.role === 'customer').map((p) => p.id)
        : [targetProfileId];

    for (const pid of targets) {
      db.notifications.unshift({
        id: makeId('notif'),
        profile_id: pid,
        title: title.trim(),
        message: message.trim(),
        category: category || 'system',
        is_read: false,
        created_at: now,
      });
    }
    db.audit_logs.unshift({
      id: makeId('aud'),
      actor_id: actorId,
      actor_role: actorRole,
      action: 'SEND_NOTIFICATION',
      target_table: 'notifications',
      target_id: targetProfileId,
      details: { title: title.trim(), recipient_count: targets.length },
      created_at: now,
    });
    writeDemoDB(db);
  },

  async updateSystemSetting({ actorId, actorRole, key, value }) {
    if (actorRole !== 'owner') {
      throw new Error('Forbidden: Only the Bank Owner can update system-wide configuration.');
    }
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('system_settings')
        .upsert({ key, value, updated_by: actorId, updated_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
      return;
    }

    const db = readDemoDB();
    const existing = db.system_settings.find((s) => s.key === key);
    const now = new Date().toISOString();
    if (existing) {
      existing.value = value;
      existing.updated_at = now;
    } else {
      db.system_settings.push({ key, value, updated_at: now });
    }
    db.audit_logs.unshift({
      id: makeId('aud'),
      actor_id: actorId,
      actor_role: actorRole,
      action: 'UPDATE_SYSTEM_SETTING',
      target_table: 'system_settings',
      target_id: key,
      details: value,
      created_at: now,
    });
    writeDemoDB(db);
  },
};
