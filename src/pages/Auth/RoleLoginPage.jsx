import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { NovaLogo } from '../../components/NovaLogo';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { DEMO_PORTAL_CREDENTIALS } from '../../services/demoStore';

const ROLE_META = {
  customer: {
    title: 'Customer Sign In',
    subtitle: 'Access your personal accounts, instant transfers, and financial insights.',
    badge: 'Personal Banking Portal',
    accent: 'from-emerald-500 to-teal-500',
    allowSignup: true,
    restrictionNote: null,
  },
  employee: {
    title: 'Employee Portal Login',
    subtitle: 'Authorized Namma Bank 🤝 operations and customer support staff only.',
    badge: 'Staff Operations',
    accent: 'from-cyan-500 to-blue-600',
    allowSignup: false,
    restrictionNote: 'Employee accounts cannot be self-registered. Provisioned exclusively by Administrators.',
  },
  admin: {
    title: 'Administrator Console Login',
    subtitle: 'Manage customer accounts, staff provisioning, compliance flags, and audit logs.',
    badge: 'Administrative Tier',
    accent: 'from-amber-500 to-orange-600',
    allowSignup: false,
    restrictionNote: 'Administrator accounts are provisioned strictly by the Bank Owner.',
  },
  owner: {
    title: 'Bank Owner / Super Admin Login',
    subtitle: 'Executive banking oversight, governance, and global system policy control.',
    badge: 'Executive Tier',
    accent: 'from-violet-500 to-purple-600',
    allowSignup: false,
    restrictionNote: 'Preconfigured executive access only. Public registration is disabled.',
  },
};

export function RoleLoginPage({ role }) {
  const meta = ROLE_META[role] || ROLE_META.customer;
  const { login, isSupabaseConfigured } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const demoCred = DEMO_PORTAL_CREDENTIALS[role];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login({ email, password, expectedRole: role });
      addToast({
        title: 'Welcome back',
        message: `Signed in to Namma Bank 🤝 ${role} portal.`,
        type: 'success',
      });
      navigate(`/${role}/dashboard`);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    if (!demoCred) return;
    setEmail(demoCred.email);
    setPassword(demoCred.password);
    setError('');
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

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <Link to="/" className="inline-block">
              <NovaLogo showTagline size="lg" />
            </Link>
          </div>

          <div className="nova-card p-6 sm:p-8 shadow-xl">
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${meta.accent} px-3 py-1 text-[11px] font-semibold text-white`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {meta.badge}
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                {isSupabaseConfigured ? 'Live Auth' : 'Demo Mode'}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">{meta.title}</h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{meta.subtitle}</p>

            {error && (
              <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" role="presentation" onClick={() => setError('')}>
                <div role="alertdialog" aria-modal="true" aria-labelledby="login-error-title" className="w-full max-w-sm rounded-2xl border border-rose-500/20 bg-white p-6 text-center shadow-2xl dark:border-rose-500/20 dark:bg-[#111B2E]" onClick={(event) => event.stopPropagation()}>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10"><AlertCircle className="h-6 w-6 text-rose-500" /></div>
                  <h2 id="login-error-title" className="mt-3 text-base font-bold text-slate-900 dark:text-white">Unable to sign in</h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{error}</p>
                  <button type="button" autoFocus onClick={() => setError('')} className="nova-btn-primary mt-5 w-full">Try again</button>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@novabank.demo"
                  className="nova-input mt-1.5"
                  autoComplete="username"
                  required
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="nova-input pr-10"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                data-testid="login-submit"
                className="nova-btn-primary w-full py-2.5"
              >
                <Lock className="h-4 w-4" />
                {submitting ? 'Verifying Credentials...' : `Sign In to ${role.charAt(0).toUpperCase() + role.slice(1)} Portal`}
              </button>
            </form>

            {meta.allowSignup ? (
              <p className="mt-5 text-center text-xs text-slate-600 dark:text-slate-400">
                New to Namma Bank 🤝?{' '}
                <Link to="/customer/signup" className="font-semibold text-emerald-500 hover:underline">
                  Open a Customer Account
                </Link>
              </p>
            ) : (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 dark:border-[#1F2F4A] dark:bg-[#0B1426] dark:text-slate-400">
                {meta.restrictionNote}
              </div>
            )}

            {!isSupabaseConfigured && demoCred && (
              <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Local Demo Credentials ({demoCred.label})
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {demoCred.email} • {demoCred.password}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={fillDemo}
                    data-testid="fill-demo-credentials"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-400"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Auto-Fill
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick Role Switcher */}
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Portals:</span>
            <Link to="/customer/login" className={role === 'customer' ? 'font-bold text-emerald-500' : 'hover:text-emerald-500'}>
              Customer
            </Link>
            <span>•</span>
            <Link to="/employee/login" className={role === 'employee' ? 'font-bold text-emerald-500' : 'hover:text-emerald-500'}>
              Employee
            </Link>
            <span>•</span>
            <Link to="/admin/login" className={role === 'admin' ? 'font-bold text-emerald-500' : 'hover:text-emerald-500'}>
              Admin
            </Link>
            <span>•</span>
            <Link to="/owner/login" className={role === 'owner' ? 'font-bold text-emerald-500' : 'hover:text-emerald-500'}>
              Owner
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
