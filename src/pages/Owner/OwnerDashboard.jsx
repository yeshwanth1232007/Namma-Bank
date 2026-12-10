import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Shield,
  Users,
  Briefcase,
  Activity,
  ScrollText,
  Settings,
  UserPlus,
  Save,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { DashboardSkeleton } from '../../components/SkeletonLoader';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { bankingService } from '../../services/bankingService';
import { formatCompactCurrency, formatCurrency, formatDateTime } from '../../utils/formatters';

const NAV_ITEMS = [
  { id: 'overview', label: 'Executive Overview', icon: Crown },
  { id: 'admins', label: 'Administrator Management', icon: Shield },
  { id: 'employees', label: 'Employee Oversight', icon: Briefcase },
  { id: 'accounts', label: 'Account Oversight', icon: Users },
  { id: 'audit', label: 'Audit & Activity', icon: ScrollText },
  { id: 'settings', label: 'System Configuration', icon: Settings },
];

export function OwnerDashboard() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    profiles: [],
    customers: [],
    employees: [],
    administrators: [],
    accounts: [],
    transactions: [],
    flaggedTransactions: [],
    auditLogs: [],
    systemSettings: [],
  });

  const [adminForm, setAdminForm] = useState({
    fullName: '',
    email: '',
    password: '',
    region: 'Pan-India Operations',
  });

  const [dailyCap, setDailyCap] = useState(250000);
  const [sessionTimeout, setSessionTimeout] = useState(30);

  const loadData = useCallback(async () => {
    try {
      const res = await bankingService.getAdminWorkspace();
      setData(res);
      const capSetting = res.systemSettings?.find((s) => s.key === 'daily_transfer_cap');
      if (capSetting?.value?.default_inr) setDailyCap(capSetting.value.default_inr);
      const secSetting = res.systemSettings?.find((s) => s.key === 'security_policy');
      if (secSetting?.value?.session_timeout_minutes) {
        setSessionTimeout(secSetting.value.session_timeout_minutes);
      }
    } catch (err) {
      addToast({ title: 'Load Error', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalLiquidity = useMemo(
    () => data.accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [data.accounts]
  );

  const totalVolume = useMemo(
    () => data.transactions.reduce((sum, t) => sum + Number(t.amount || 0), 0),
    [data.transactions]
  );

  const volumeSeries = useMemo(
    () => [
      { label: 'W1', volume: 145000 },
      { label: 'W2', volume: 210000 },
      { label: 'W3', volume: 184000 },
      { label: 'W4', volume: totalVolume || 238600 },
    ],
    [totalVolume]
  );

  const handleAppointAdmin = async (e) => {
    e.preventDefault();
    try {
      await bankingService.createAdministratorAccount({
        actorId: profile.id,
        actorRole: profile.role,
        ...adminForm,
      });
      addToast({
        title: 'Administrator Appointed',
        message: `${adminForm.fullName} granted Admin console access.`,
        type: 'success',
      });
      setAdminForm({ fullName: '', email: '', password: '', region: 'Pan-India Operations' });
      await loadData();
    } catch (err) {
      addToast({ title: 'Appointment Failed', message: err.message, type: 'error' });
    }
  };

  const handleSavePolicies = async (e) => {
    e.preventDefault();
    try {
      await bankingService.updateSystemSetting({
        actorId: profile.id,
        actorRole: profile.role,
        key: 'daily_transfer_cap',
        value: { default_inr: Number(dailyCap), max_inr: 1000000 },
      });
      await bankingService.updateSystemSetting({
        actorId: profile.id,
        actorRole: profile.role,
        key: 'security_policy',
        value: {
          session_timeout_minutes: Number(sessionTimeout),
          mfa_required_for_staff: true,
          idempotency_window_hours: 24,
        },
      });
      addToast({
        title: 'Configuration Saved',
        message: 'Bank-wide policy thresholds updated and logged.',
        type: 'success',
      });
      await loadData();
    } catch (err) {
      addToast({ title: 'Save Failed', message: err.message, type: 'error' });
    }
  };

  if (loading) {
    return (
      <DashboardLayout navItems={NAV_ITEMS} activeTab={activeTab} onSelectTab={setActiveTab}>
        <DashboardSkeleton />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout navItems={NAV_ITEMS} activeTab={activeTab} onSelectTab={setActiveTab}>
      {/* EXECUTIVE OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="nova-card p-6 bg-gradient-to-r from-[#0B1426] via-[#1B1738] to-[#0E2A32] text-white border-[#2A2655]">
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
              Bank Owner • Highest Clearance Tier
            </p>
            <h1 className="mt-1 text-2xl font-extrabold">{profile?.full_name} — Executive Command</h1>
            <p className="mt-1 text-xs text-slate-300">
              Total Bank Liquidity:{' '}
              <span className="font-mono font-bold text-emerald-400">{formatCurrency(totalLiquidity)}</span>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="nova-card p-4">
              <p className="text-xs text-slate-500">Total Customers</p>
              <p className="mt-1.5 text-2xl font-bold font-mono">{data.customers.length}</p>
            </div>
            <div className="nova-card p-4">
              <p className="text-xs text-slate-500">Total Employees</p>
              <p className="mt-1.5 text-2xl font-bold font-mono">{data.employees.length}</p>
            </div>
            <div className="nova-card p-4">
              <p className="text-xs text-slate-500">Administrators</p>
              <p className="mt-1.5 text-2xl font-bold font-mono text-violet-500">
                {data.administrators.length}
              </p>
            </div>
            <div className="nova-card p-4">
              <p className="text-xs text-slate-500">Bank Accounts</p>
              <p className="mt-1.5 text-2xl font-bold font-mono">{data.accounts.length}</p>
            </div>
            <div className="nova-card p-4">
              <p className="text-xs text-slate-500">Transaction Volume</p>
              <p className="mt-1.5 text-2xl font-bold font-mono text-emerald-500">
                {formatCompactCurrency(totalVolume)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="nova-card p-6 lg:col-span-7">
              <h3 className="text-base font-bold inline-flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-500" />
                Platform Transaction Volume Trend
              </h3>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={volumeSeries}>
                    <defs>
                      <linearGradient id="ownerVol" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                    <YAxis stroke="#94A3B8" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1426',
                        borderColor: '#1F2F4A',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Area type="monotone" dataKey="volume" stroke="#10B981" fill="url(#ownerVol)" strokeWidth={2} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="nova-card p-6 lg:col-span-5 space-y-3">
              <h3 className="text-base font-bold">Latest Governance Audit Events</h3>
              {data.auditLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-slate-200 p-3 text-xs dark:border-[#1F2F4A]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-emerald-500">{log.action}</span>
                    <span className="uppercase text-[10px] text-slate-400">{log.actor_role}</span>
                  </div>
                  <p className="mt-1 text-slate-500">{formatDateTime(log.created_at)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ADMINISTRATOR MANAGEMENT */}
      {activeTab === 'admins' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="nova-card p-6 lg:col-span-5">
            <h3 className="text-base font-bold">Appoint New Administrator</h3>
            <p className="mt-1 text-xs text-slate-500">
              Exclusive to the Bank Owner. Admins cannot modify owner-level privileges.
            </p>
            <form onSubmit={handleAppointAdmin} className="mt-4 space-y-3">
              <input
                type="text"
                value={adminForm.fullName}
                onChange={(e) => setAdminForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Administrator Full Name *"
                className="nova-input"
                required
              />
              <input
                type="email"
                value={adminForm.email}
                onChange={(e) => setAdminForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Corporate Email *"
                className="nova-input"
                required
              />
              <input
                type="password"
                value={adminForm.password}
                onChange={(e) => setAdminForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Initial Password (min 8 chars) *"
                className="nova-input"
                required
              />
              <input
                type="text"
                value={adminForm.region}
                onChange={(e) => setAdminForm((p) => ({ ...p, region: e.target.value }))}
                placeholder="Assigned Region"
                className="nova-input"
              />
              <button type="submit" className="nova-btn-primary w-full">
                <UserPlus className="h-4 w-4" />
                Appoint Administrator
              </button>
            </form>
          </div>

          <div className="nova-card p-6 lg:col-span-7 space-y-3">
            <h3 className="text-base font-bold">Executive & Administrative Roster</h3>
            {data.administrators.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-[#1F2F4A]"
              >
                <div>
                  <p className="text-sm font-bold">{a.profile?.full_name || a.admin_code}</p>
                  <p className="text-xs text-slate-500">
                    {a.admin_code} • {a.assigned_region}
                  </p>
                  <p className="text-xs text-slate-400">{a.profile?.email}</p>
                </div>
                <span
                  className={`nova-badge uppercase ${
                    a.clearance_level === 'owner'
                      ? 'bg-violet-500/15 text-violet-500'
                      : 'bg-amber-500/15 text-amber-500'
                  }`}
                >
                  {a.clearance_level}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EMPLOYEE OVERSIGHT */}
      {activeTab === 'employees' && (
        <div className="nova-card p-6 space-y-4">
          <h3 className="text-lg font-bold">Employee Oversight</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.employees.map((e) => (
              <div key={e.id} className="rounded-xl border border-slate-200 p-4 dark:border-[#1F2F4A]">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold">{e.profile?.full_name || e.employee_code}</h4>
                  <span className="font-mono text-xs text-emerald-500">{e.employee_code}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {e.designation} • {e.department}
                </p>
                <p className="mt-1 text-xs text-slate-400">Branch: {e.branch_name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ACCOUNT OVERSIGHT */}
      {activeTab === 'accounts' && (
        <div className="nova-card p-6 space-y-4">
          <h3 className="text-lg font-bold">Global Account & Operational Oversight</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1F2F4A]">
                <tr>
                  <th className="py-3 pr-4">Account Number</th>
                  <th className="py-3 pr-4">Holder</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4">Balance</th>
                  <th className="py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-[#1F2F4A]">
                {data.accounts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-4 font-mono font-semibold">{a.account_number}</td>
                    <td className="py-3 pr-4">{a.owner_name || a.customer_code}</td>
                    <td className="py-3 pr-4">{a.account_type}</td>
                    <td className="py-3 pr-4 font-mono font-bold">{formatCurrency(a.balance)}</td>
                    <td className="py-3">
                      <span
                        className={`nova-badge ${
                          a.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-rose-500/15 text-rose-500'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="nova-card p-6 space-y-4">
          <h3 className="text-lg font-bold">Immutable System Audit Logs</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1F2F4A]">
                <tr>
                  <th className="py-3 pr-4">Timestamp</th>
                  <th className="py-3 pr-4">Actor Role</th>
                  <th className="py-3 pr-4">Action</th>
                  <th className="py-3">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-[#1F2F4A]">
                {data.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap">{formatDateTime(log.created_at)}</td>
                    <td className="py-2.5 pr-4 uppercase font-semibold text-violet-500">{log.actor_role}</td>
                    <td className="py-2.5 pr-4 font-mono">{log.action}</td>
                    <td className="py-2.5 font-mono text-slate-500">{log.target_table}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SYSTEM CONFIGURATION */}
      {activeTab === 'settings' && (
        <div className="nova-card max-w-xl p-6">
          <h3 className="text-lg font-bold">System Configuration & Security Policy</h3>
          <p className="mt-1 text-xs text-slate-500">
            Bank-wide operational thresholds controlled exclusively by the Bank Owner.
          </p>
          <form onSubmit={handleSavePolicies} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold">Default Daily Transfer Limit (INR)</label>
              <input
                type="number"
                value={dailyCap}
                onChange={(e) => setDailyCap(e.target.value)}
                className="nova-input mt-1 font-mono"
                min={10000}
                max={1000000}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold">Session Timeout (Minutes)</label>
              <input
                type="number"
                value={sessionTimeout}
                onChange={(e) => setSessionTimeout(e.target.value)}
                className="nova-input mt-1 font-mono"
                min={5}
                max={120}
              />
            </div>
            <button type="submit" className="nova-btn-primary">
              <Save className="h-4 w-4" />
              Save Global Configuration
            </button>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
