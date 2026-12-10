import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, UserPlus } from 'lucide-react';
import { NovaLogo } from '../../components/NovaLogo';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export function CustomerSignupPage() {
  const { signupCustomer, resendConfirmationEmail } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    city: 'Bengaluru',
    password: '',
    confirmPassword: '',
    transactionPin: '',
    confirmTransactionPin: '',
    accountType: 'Savings',
  });
  const [error, setError] = useState('');
  const [confirmationMessage, setConfirmationMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [canResendConfirmation, setCanResendConfirmation] = useState(false);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setConfirmationMessage('');
    setCanResendConfirmation(false);

    if (!form.fullName.trim() || !form.email.trim() || !form.password) {
      setError('Please complete all required fields: Full Name, Email, and Password.');
      return;
    }
    if (!/^\d{4,6}$/.test(form.transactionPin)) { setError('Transaction PIN must contain 4 to 6 digits.'); return; }
    if (form.transactionPin !== form.confirmTransactionPin) { setError('Transaction PINs do not match.'); return; }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match. Please re-enter carefully.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signupCustomer({
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        phone: form.phone,
        city: form.city,
        accountType: form.accountType,
        pin: form.transactionPin,
      });

      if (result.requiresEmailConfirmation) {
        setConfirmationMessage(
          'Registration submitted. Check your email and click the confirmation link. After confirming, return here and sign in manually.'
        );
        return;
      }

      if (result.emailConfirmationDisabled) {
        setConfirmationMessage(
          'Email confirmation is disabled in Supabase, so no verification email was sent. The account was not signed in. Enable Authentication → Sign In / Providers → Email → Confirm email in Supabase, then try again.'
        );
        return;
      }

      addToast({
        title: 'Account Created',
        message: `Your Namma Bank 🤝 ${form.accountType} account is ready in the simulated banking environment.`,
        type: 'success',
      });
      navigate('/customer/dashboard');
    } catch (err) {
      const message = err.message || 'Registration failed.';
      setError(message);
      const normalized = message.toLowerCase();
      setCanResendConfirmation(
        normalized.includes('confirmation email') ||
        normalized.includes('already exists') ||
        normalized.includes('already registered') ||
        normalized.includes('email rate limit') ||
        normalized.includes('smtp')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendConfirmation = async () => {
    setError('');
    setConfirmationMessage('');
    setResendingConfirmation(true);
    try {
      await resendConfirmationEmail(form.email);
      setCanResendConfirmation(false);
      setConfirmationMessage(
        'A new confirmation email has been requested. Check your inbox and spam folder, then click the latest confirmation link.'
      );
    } catch (err) {
      setError(err.message || 'Unable to resend the confirmation email.');
      setCanResendConfirmation(true);
    } finally {
      setResendingConfirmation(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#060D1A]">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <Link to="/" className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-emerald-500 dark:text-slate-300">
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <ThemeToggle compact />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-6">
        <div className="w-full max-w-lg space-y-6">
          <div className="text-center">
            <Link to="/" className="inline-block">
              <NovaLogo showTagline size="lg" />
            </Link>
          </div>

          <div className="nova-card p-6 sm:p-8 shadow-xl">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Open a Namma Bank 🤝 Account
            </h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Choose the account that fits your needs. This is a simulated banking environment.
            </p>

            {error && (
              <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" role="presentation" onClick={() => setError('')}>
                <div role="alertdialog" aria-modal="true" aria-labelledby="signup-error-title" className="w-full max-w-sm rounded-2xl border border-rose-500/20 bg-white p-6 text-center shadow-2xl dark:bg-[#111B2E]" onClick={(event) => event.stopPropagation()}>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10"><AlertCircle className="h-6 w-6 text-rose-500" /></div>
                  <h2 id="signup-error-title" className="mt-3 text-base font-bold text-slate-900 dark:text-white">Account could not be created</h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{error}</p>
                  {canResendConfirmation && (
                    <button
                      type="button"
                      disabled={resendingConfirmation}
                      onClick={handleResendConfirmation}
                      className="nova-btn-primary mt-5 w-full"
                    >
                      {resendingConfirmation ? 'Sending confirmation email...' : 'Resend confirmation email'}
                    </button>
                  )}
                  <button
                    type="button"
                    autoFocus={!canResendConfirmation}
                    onClick={() => setError('')}
                    className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold ${canResendConfirmation ? 'mt-2 border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800' : 'nova-btn-primary mt-5'}`}
                  >
                    {canResendConfirmation ? 'Close' : 'Review details'}
                  </button>
                </div>
              </div>
            )}

            {confirmationMessage && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{confirmationMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label htmlFor="signup-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Full Name *
                </label>
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="name"
                  value={form.fullName}
                  onChange={handleChange('fullName')}
                  placeholder="e.g., Aarav Kulkarni"
                  className="nova-input mt-1.5"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="signup-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Email Address *
                  </label>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange('email')}
                    placeholder="aarav@example.com"
                    className="nova-input mt-1.5"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="signup-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Phone Number
                  </label>
                  <input
                    id="signup-phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={handleChange('phone')}
                    placeholder="+91-98000-00000"
                    className="nova-input mt-1.5"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-account-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Account Type *</label>
                <select id="signup-account-type" value={form.accountType} onChange={handleChange('accountType')} className="nova-input mt-1.5" required>
                  <option value="Savings">Savings Account — Personal banking</option>
                  <option value="Current">Current Account — Business transactions</option>
                  <option value="Salary">Salary Account — Monthly salary credits</option>
                  <option value="Fixed Deposit">Fixed Deposit — Simulated fixed-term deposit</option>
                </select>
              </div>

              <div>
                <label htmlFor="signup-city" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  City
                </label>
                <input
                  id="signup-city"
                  type="text"
                  value={form.city}
                  onChange={handleChange('city')}
                  placeholder="Bengaluru"
                  className="nova-input mt-1.5"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="signup-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Password (min 8 chars) *
                  </label>
                  <input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    value={form.password}
                    onChange={handleChange('password')}
                    placeholder="••••••••"
                    className="nova-input mt-1.5"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="signup-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Confirm Password *
                  </label>
                  <input
                    id="signup-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={handleChange('confirmPassword')}
                    placeholder="••••••••"
                    className="nova-input mt-1.5"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div><label htmlFor="signup-transaction-pin" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Transaction PIN (4–6 digits) *</label>
                  <input id="signup-transaction-pin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={form.transactionPin} onChange={handleChange('transactionPin')} placeholder="Enter 4–6 digit PIN" className="nova-input mt-1.5" required /></div>
                <div><label htmlFor="signup-confirm-transaction-pin" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Confirm Transaction PIN *</label>
                  <input id="signup-confirm-transaction-pin" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={form.confirmTransactionPin} onChange={handleChange('confirmTransactionPin')} placeholder="Re-enter transaction PIN" className="nova-input mt-1.5" required /></div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                data-testid="signup-submit"
                className="nova-btn-primary w-full py-2.5"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Creating Account...' : 'Create Customer Account'}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-600 dark:text-slate-400">
              Already have a customer account?{' '}
              <Link to="/customer/login" className="font-semibold text-emerald-500 hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
