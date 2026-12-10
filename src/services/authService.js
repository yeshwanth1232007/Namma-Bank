import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  clearDemoSession,
  makeId,
  readDemoDB,
  readDemoSession,
  writeDemoDB,
  writeDemoSession,
} from './demoStore';
import { isValidEmail } from '../utils/formatters';

function mapAuthError(err) {
  const msg = (err?.message || '').toLowerCase();
  const code = (err?.code || err?.error_code || '').toLowerCase();

  if (msg.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please verify your credentials and try again.';
  }
  if (
    code === 'email_address_not_authorized' ||
    msg.includes('email address not authorized') ||
    msg.includes('not authorized to send')
  ) {
    return 'Supabase blocked this confirmation email because its built-in mail service only sends to project organisation members. Configure custom SMTP in Supabase Authentication → Emails, then resend the confirmation email.';
  }
  if (
    code === 'over_email_send_rate_limit' ||
    msg.includes('email rate limit exceeded') ||
    msg.includes('rate limit')
  ) {
    return 'Supabase has reached its built-in email sending limit (currently 2 emails per hour). Configure custom SMTP in Supabase Authentication → Emails, then resend the confirmation email.';
  }
  if (msg.includes('error sending confirmation email')) {
    return 'Supabase could not send the confirmation email. Check Authentication → Logs for the SMTP error. The built-in mail service only sends to project organisation members and is limited to 2 emails per hour; configure custom SMTP, then resend.';
  }
  if (msg.includes('already registered') || msg.includes('user already exists') || msg.includes('duplicate')) {
    return 'An account with this email already exists. Sign in, or resend its confirmation email if it has not been verified yet.';
  }
  if (msg.includes('jwt expired') || msg.includes('session')) {
    return 'Your session has expired. Please sign in again to continue.';
  }
  return err?.message || 'Authentication failed. Please try again.';
}

export const authService = {
  async getCurrentSessionProfile() {
    if (isSupabaseConfigured && supabase) {
      const { data: sessionData, error: sessErr } = await supabase.auth.getSession();
      if (sessErr) throw new Error(mapAuthError(sessErr));
      const user = sessionData?.session?.user;
      if (!user) return null;

      const { data: profile, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (profErr || !profile) return null;
      return profile;
    }

    const session = readDemoSession();
    if (!session) return null;
    const db = readDemoDB();
    const profile = db.profiles.find((p) => p.id === session.user_id);
    if (!profile || profile.status !== 'active') {
      clearDemoSession();
      return null;
    }
    return profile;
  },

  async signInWithRole({ email, password, expectedRole }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail || !cleanPassword) {
      throw new Error('Please fill in all required fields (email and password).');
    }
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });
      if (error) throw new Error(mapAuthError(error));

      let { data: profile, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      // A verified Auth identity may pre-date the public profile trigger being
      // installed. Recover only customer accounts through the server-side RPC.
      if ((!profile || profErr) && expectedRole === 'customer') {
        const { error: recoveryError } = await supabase.rpc('ensure_customer_profile');

        if (recoveryError) {
          await supabase.auth.signOut();
          const recoveryMessage = recoveryError.message || 'Unknown database error';
          if (
            recoveryMessage.includes('ensure_customer_profile') ||
            recoveryMessage.includes('Could not find the function') ||
            recoveryMessage.includes('schema cache')
          ) {
            throw new Error(
              'Your email and password are valid, but your customer profile is missing. The NOVA BANK database repair has not been applied yet. Apply supabase/migrations/20261210_repair_missing_customer_profiles.sql in Supabase SQL Editor, then sign in again.'
            );
          }
          throw new Error(`Your account needs profile recovery, but Supabase returned: ${recoveryMessage}`);
        }

        const refreshed = await supabase
          .from('profiles')
          .select('*')
          .eq('id', data.user.id)
          .maybeSingle();

        profile = refreshed.data;
        profErr = refreshed.error;
      }

      if (profErr || !profile) {
        await supabase.auth.signOut();
        throw new Error(
          profErr?.message
            ? `Your customer profile could not be loaded: ${profErr.message}`
            : 'Your email and password are valid, but your customer profile is still missing. Contact NOVA BANK support.'
        );
      }

      if (profile.status !== 'active') {
        await supabase.auth.signOut();
        throw new Error(`Account is currently ${profile.status}. Please contact bank administration.`);
      }

      if (profile.role !== expectedRole) {
        await supabase.auth.signOut();
        throw new Error(
          `Unauthorized access: Your account (${profile.role}) is not permitted to sign in through the ${expectedRole} portal.`
        );
      }

      await supabase
        .from('profiles')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', profile.id);

      await supabase.from('audit_logs').insert({
        actor_id: profile.id,
        actor_role: profile.role,
        action: 'USER_LOGIN',
        target_table: 'profiles',
        target_id: profile.id,
        details: { portal: expectedRole },
      });

      return profile;
    }

    // Local Demo Mode
    const db = readDemoDB();
    const profile = db.profiles.find((p) => p.email.toLowerCase() === cleanEmail);
    if (!profile) {
      throw new Error('Account not found. Please check your email address.');
    }
    const storedPassword = db.passwords[profile.email.toLowerCase()] ?? db.passwords[profile.email];
    if (storedPassword !== cleanPassword) {
      throw new Error('Incorrect password. Please verify your password and try again.');
    }
    if (profile.status !== 'active') {
      throw new Error(`Account is ${profile.status}. Contact NOVA BANK administration.`);
    }
    if (profile.role !== expectedRole) {
      throw new Error(
        `Unauthorized access: Your role (${profile.role}) cannot access the ${expectedRole} portal.`
      );
    }

    profile.last_login_at = new Date().toISOString();
    db.audit_logs.unshift({
      id: makeId('aud'),
      actor_id: profile.id,
      actor_role: profile.role,
      action: 'USER_LOGIN',
      target_table: 'profiles',
      target_id: profile.id,
      details: { portal: expectedRole },
      created_at: new Date().toISOString(),
    });
    writeDemoDB(db);
    writeDemoSession(profile);
    return profile;
  },

  async verifyTransactionPin({ profileId, pin }) {
    const cleanPin = String(pin || '');
    if (!/^\\d{4,6}$/.test(cleanPin)) throw new Error('Enter your 4 to 6 digit transaction PIN.');
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('verify_transaction_pin', { p_pin: cleanPin });
      if (error) throw new Error(error.message || 'Transaction PIN verification failed.');
      if (data !== true) throw new Error('Incorrect transaction PIN.');
      return true;
    }
    const db = readDemoDB();
    const profile = db.profiles.find((item) => item.id === profileId);
    if (!profile) throw new Error('Authenticated profile not found.');
    const expected = db.transaction_pins?.[String(profile.email).toLowerCase()] || profile.transaction_pin;
    if (!expected) throw new Error('No transaction PIN is set for this demo account.');
    if (String(expected) !== cleanPin) throw new Error('Incorrect transaction PIN.');
    return true;
  },

  async resendCustomerConfirmation(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      throw new Error('Enter the email address you used to create your NOVA BANK account.');
    }
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Email confirmation is only available when Supabase is configured.');
    }

    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/confirmed`,
      },
    });
    if (error) throw new Error(mapAuthError(error));
    return data;
  },

  async customerSignUp({ fullName, email, password, phone, city, accountType = 'Savings', pin }) {
    const allowedAccountTypes = ['Savings', 'Current', 'Salary', 'Fixed Deposit'];
    const selectedAccountType = allowedAccountTypes.includes(accountType) ? accountType : 'Savings';
    const cleanName = String(fullName || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanName || !cleanEmail || !cleanPassword) {
      throw new Error('Missing required fields: Full Name, Email, and Password are required.');
    }
    if (cleanName.length < 2) {
      throw new Error('Full Name must be at least 2 characters.');
    }
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Invalid email address format.');
    }
    if (cleanPassword.length < 8) {
      throw new Error('Password must be at least 8 characters for account security.');
    }
    if (!/^\\d{4,6}$/.test(String(pin || ''))) {
      throw new Error('Set a 4 to 6 digit transaction PIN.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: cleanPassword,
        options: {
          // Supabase verifies the email first, then returns the customer to a
          // confirmation-only screen. The customer must sign in separately.
          emailRedirectTo: `${window.location.origin}/auth/confirmed`,
          data: {
            full_name: cleanName,
            phone: phone || null,
            city: city || 'Bengaluru',
            account_type: selectedAccountType,
            transaction_pin: String(pin),
          },
        },
      });
      if (error) throw new Error(mapAuthError(error));

      if (!data.session) {
        return {
          requiresEmailConfirmation: true,
          profile: null,
        };
      }

      // A session immediately after signup means email confirmation is not
      // enforced in the Supabase project settings. Do not leave the user signed in.
      await supabase.auth.signOut({ scope: 'local' });
      return {
        requiresEmailConfirmation: false,
        emailConfirmationDisabled: true,
        profile: null,
      };
    }

    // Local Demo Mode — always hardcodes role = 'customer'
    const db = readDemoDB();
    const exists = db.profiles.some((p) => p.email.toLowerCase() === cleanEmail);
    if (exists) {
      throw new Error('Duplicate registration: An account with this email already exists.');
    }

    const now = new Date().toISOString();
    const profileId = makeId('prof');
    const customerId = makeId('cust');
    const accountId = makeId('acct');
    const accountNumber = `4091${Math.floor(10000000 + Math.random() * 89999999)}`;
    const customerCode = `CUST-${Math.floor(100000 + Math.random() * 899999)}`;

    const newProfile = {
      id: profileId,
      transaction_pin: String(pin),
      full_name: cleanName,
      email: cleanEmail,
      phone: phone || '+91-98000-12345',
      role: 'customer',
      status: 'active',
      last_login_at: now,
      created_at: now,
    };

    db.passwords[cleanEmail] = cleanPassword;
    db.transaction_pins = { ...(db.transaction_pins || {}), [cleanEmail]: String(pin) };
    db.profiles.push(newProfile);
    db.customers.push({
      id: customerId,
      profile_id: profileId,
      customer_code: customerCode,
      date_of_birth: null,
      address: '',
      city: city || 'Bengaluru',
      kyc_status: 'verified',
      pan_last4: '1024',
      created_at: now,
    });
    db.bank_accounts.push({
      id: accountId,
      customer_id: customerId,
      account_number: accountNumber,
      account_type: selectedAccountType,
      balance: 15000.0,
      currency: 'INR',
      status: 'active',
      ifsc_code: 'NOVA0001042',
      daily_transfer_limit: 250000.0,
      created_at: now,
    });
    db.transactions.unshift({
      id: makeId('txn'),
      reference_id: `NB-OPEN-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      idempotency_key: null,
      from_account_id: null,
      to_account_id: accountId,
      transaction_type: 'credit',
      amount: 15000.0,
      balance_after_sender: null,
      balance_after_receiver: 15000.0,
      description: 'NOVA BANK Welcome Onboarding Bonus (Simulated)',
      category: 'Deposit',
      status: 'completed',
      initiated_by: profileId,
      created_at: now,
    });
    db.notifications.unshift({
      id: makeId('notif'),
      profile_id: profileId,
      title: 'Welcome to NOVA BANK',
      message: `Your ${selectedAccountType} account ${accountNumber} has been opened in demo mode.`,
      category: 'account',
      is_read: false,
      created_at: now,
    });
    db.audit_logs.unshift({
      id: makeId('aud'),
      actor_id: profileId,
      actor_role: 'customer',
      action: 'CUSTOMER_SIGNUP',
      target_table: 'customers',
      target_id: customerId,
      details: { email: cleanEmail, account_number: accountNumber, account_type: selectedAccountType },
      created_at: now,
    });

    writeDemoDB(db);
    writeDemoSession(newProfile);
    return { requiresEmailConfirmation: false, profile: newProfile };
  },

  async signOut() {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
      return;
    }
    clearDemoSession();
  },
};
