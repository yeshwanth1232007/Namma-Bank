import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Lock,
  Activity,
  Users,
  Briefcase,
  UserCog,
  Crown,
  Sparkles,
  CheckCircle2,
  Database,
  RefreshCw,
} from 'lucide-react';
import { NovaLogo } from '../../components/NovaLogo';
import { ThemeToggle } from '../../components/ThemeToggle';
import { useAuth } from '../../contexts/AuthContext';

const PORTALS = [
  {
    role: 'Customer Banking',
    path: '/customer/login',
    signupPath: '/customer/signup',
    icon: Users,
    accent: 'from-emerald-500 to-teal-500',
    badge: 'Public Access & Self-Signup',
    description:
      'Manage Savings & Salary accounts, execute atomic fund transfers, save beneficiaries, track analytics, and download PDF statements.',
  },
  {
    role: 'Employee Operations',
    path: '/employee/login',
    icon: Briefcase,
    accent: 'from-cyan-500 to-blue-500',
    badge: 'Staff Provisioned Only',
    description:
      'Look up customer profiles, inspect account health, resolve support tickets, and flag suspicious transactions for review.',
  },
  {
    role: 'Administrator Console',
    path: '/admin/login',
    icon: UserCog,
    accent: 'from-amber-500 to-orange-500',
    badge: 'Owner Appointed Only',
    description:
      'Provision employees, freeze or activate bank accounts, review flagged transactions, inspect audit logs, and issue alerts.',
  },
  {
    role: 'Bank Owner / Super Admin',
    path: '/owner/login',
    icon: Crown,
    accent: 'from-violet-500 to-purple-600',
    badge: 'Highest Privilege Tier',
    description:
      'Executive oversight across liquidity, transaction volume, administrator governance, and bank-wide security policies.',
  },
];

export function LandingPage() {
  const { isSupabaseConfigured, profile } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#060D1A] dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-[#1F2F4A] dark:bg-[#060D1A]/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/">
            <NovaLogo showTagline />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#portals" className="hover:text-emerald-500 transition-colors">
              Role Portals
            </a>
            <a href="#security" className="hover:text-emerald-500 transition-colors">
              Architecture
            </a>
            <Link to="/customer/login" className="hover:text-emerald-500 transition-colors">
              Customer Login
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <ThemeToggle compact />
            {profile ? (
              <Link to={`/${profile.role}/dashboard`} className="nova-btn-primary">
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/customer/login" className="hidden sm:inline-flex nova-btn-secondary">
                  Sign In
                </Link>
                <Link to="/customer/signup" className="nova-btn-primary">
                  Open Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.14),_transparent_55%)]" />
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20 lg:px-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              Next-Generation Online Banking Management System
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-6xl leading-[1.1]">
              Banking,{' '}
              <span className="bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 bg-clip-text text-transparent">
                Reimagined.
              </span>
            </h1>

            <p className="max-w-2xl text-base text-slate-600 dark:text-slate-300 sm:text-lg leading-relaxed">
              Namma Bank 🤝 unifies customer wealth management, real-time atomic fund transfers,
              compliance monitoring, and multi-tier banking governance in one secure,
              role-isolated platform powered by PostgreSQL and Row Level Security.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link to="/customer/signup" className="nova-btn-primary px-6 py-3 text-sm">
                Create Customer Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#portals" className="nova-btn-secondary px-6 py-3 text-sm">
                Explore 4 Role Portals
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Atomic ACID Transfers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Idempotency Protection
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Database className="h-4 w-4 text-emerald-500" />
                {isSupabaseConfigured ? 'Supabase PostgreSQL Connected' : 'Local Demo Simulation Active'}
              </span>
            </div>
          </div>

          {/* Fintech Visual Preview Card */}
          <div className="lg:col-span-5">
            <div className="nova-card relative overflow-hidden p-6 sm:p-7 shadow-2xl border-emerald-500/20">
              <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-emerald-500/10 blur-2xl" />
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Namma Vault • Simulated Preview
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white font-mono">
                    ₹2,76,900.00
                  </p>
                </div>
                <span className="nova-badge bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  RLS Active
                </span>
              </div>

              <div className="mt-6 rounded-2xl bg-gradient-to-br from-[#0B1426] via-[#111B2E] to-[#0F2A33] p-5 text-white border border-[#243656]">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="font-semibold tracking-wider">NAMMA PLATINUM DEBIT</span>
                  <span className="font-mono text-emerald-400">IFSC: NAMM0001042</span>
                </div>
                <p className="mt-5 font-mono text-lg tracking-widest text-slate-100">
                  4091 •••• •••• 0001
                </p>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-400">
                  <span>PRIMARY SAVINGS</span>
                  <span className="text-emerald-400 font-medium">STATUS: ACTIVE</span>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                {[
                  { label: 'Consulting Retainer Settlement', amount: '+₹64,000.00', positive: true },
                  { label: 'SIP Mutual Fund Auto-Debit', amount: '-₹18,500.00', positive: false },
                  { label: 'Shared Apartment Rent Split', amount: '-₹18,500.00', positive: false },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs dark:border-[#1F2F4A] dark:bg-[#0B1426]"
                  >
                    <span className="font-medium text-slate-700 dark:text-slate-200">{item.label}</span>
                    <span
                      className={`font-mono font-semibold ${
                        item.positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                      }`}
                    >
                      {item.amount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four Role Portals */}
      <section id="portals" className="border-t border-slate-200/80 bg-slate-100/60 py-16 dark:border-[#1F2F4A] dark:bg-[#0B1426]/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              Four Dedicated Role-Based Portals
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Every banking tier operates on its own authenticated route and least-privilege access policy.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {PORTALS.map((portal) => {
              const Icon = portal.icon;
              return (
                <div key={portal.role} className="nova-card-hover flex flex-col justify-between p-6">
                  <div>
                    <div
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${portal.accent} text-white shadow-md`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="mt-4 block text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      {portal.badge}
                    </span>
                    <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                      {portal.role}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {portal.description}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-col gap-2">
                    <Link to={portal.path} className="nova-btn-primary w-full text-xs">
                      Enter Portal
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    {portal.signupPath && (
                      <Link to={portal.signupPath} className="nova-btn-secondary w-full text-xs">
                        New Customer Signup
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Security & Architecture */}
      <section id="security" className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="nova-card p-6">
              <Lock className="h-7 w-7 text-emerald-500" />
              <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                Strict Role Isolation & RLS
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Roles live in server-controlled PostgreSQL tables—never in client-editable metadata.
                Row Level Security isolates every customer’s balances and ledger entries.
              </p>
            </div>
            <div className="nova-card p-6">
              <RefreshCw className="h-7 w-7 text-teal-500" />
              <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                Atomic, Idempotent Transfers
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Debits and credits execute inside a locked PostgreSQL transaction with unique
                idempotency keys to guarantee zero double-spending or partial updates.
              </p>
            </div>
            <div className="nova-card p-6">
              <Activity className="h-7 w-7 text-cyan-500" />
              <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                Compliance & Audit Trail
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Employees can flag suspicious transactions, Administrators manage account freezes and
                staff provisioning, and Owners inspect immutable audit logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-[#1F2F4A] dark:text-slate-400">
        <div className="mx-auto max-w-7xl px-4">
          <p className="font-semibold text-slate-700 dark:text-slate-300">
            Namma Bank 🤝 — Online Banking Management System
          </p>
          <p className="mt-1">
            Academic & Hackathon Simulation Platform. Uses fictional customer accounts and simulated
            INR balances only. Do not enter real financial credentials.
          </p>
        </div>
      </footer>
    </div>
  );
}
