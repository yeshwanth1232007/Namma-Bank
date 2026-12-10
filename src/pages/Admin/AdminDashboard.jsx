import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Flag,
  FileBarChart,
  ScrollText,
  Lock,
  Unlock,
  CheckCircle2,
  Bell,
  Download,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { DashboardSkeleton } from '../../components/SkeletonLoader';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { bankingService } from '../../services/bankingService';
import { formatCompactCurrency, formatCurrency, formatDateTime } from '../../utils/formatters';

const NAV_ITEMS = [
  { id: 'overview', label: 'Admin Overview', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers & Accounts', icon: Users },
  { id: 'employees', label: 'Employee Management', icon: UserPlus },
  { id: 'compliance', label: 'Flagged Transactions', icon: Flag },
  { id: 'reports', label: 'Reports & Alerts', icon: FileBarChart },
  { id: 'audit', label: 'Audit Logs', icon: ScrollText },
];

export function AdminDashboard() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    profiles: [],
    customers: [],
    employees: [],
    accounts: [],
    transactions: [],
    flaggedTransactions: [],
    auditLogs: [],
  });

  // New employee form
  const [empForm, setEmpForm] = useState({
    fullName: '',
    email: '',
    password: '',
    department: 'Retail Banking Operations',
    designation: 'Operations Officer',
    branchName: 'Bengaluru Flagship',
  });

  // Account freeze/activate confirm dialog
  const [accountAction, setAccountAction] = useState(null);

  // Notification broadcast form
  const [notifForm, setNotifForm] = useState({
    targetProfileId: 'all_customers',
    title: '',
    message: '',
    category: 'system',
  });

  const loadData = useCallback(async () => {
    try {
      const res = await bankingService.getAdminWorkspace();
      setData(res);
    } catch (err) {
      addToast({ title: 'Load Error', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeAccountsCount = useMemo(
    () => data.accounts.filter((a) => a.status === 'active').length,
    [data.accounts]
  );

  const totalVolume = useMemo(
    () => data.transactions.reduce((sum, t) => sum + Number(t.amount || 0), 0),
    [data.transactions]
  );

  const accountChartData = useMemo(() => {
    const groups = {};
    data.accounts.forEach((a) => {
      groups[a.account_type] = (groups[a.account_type] || 0) + Number(a.balance || 0);
    });
    return Object.entries(groups).map(([type, balance]) => ({ type, balance }));
  }, [data.accounts]);

  const handleProvisionEmployee = async (e) => {
    e.preventDefault();
    try {
      await bankingService.createEmployeeAccount({
        actorId: profile.id,
        actorRole: profile.role,
        ...empForm,
      });
      addToast({
        title: 'Employee Provisioned',
        message: `${empForm.fullName} can now sign in via /employee/login.`,
        type: 'success',
      });
      setEmpForm({
        fullName: '',
        email: '',
        password: '',
        department: 'Retail Banking Operations',
        designation: 'Operations Officer',
        branchName: 'Bengaluru Flagship',
      });
      await loadData();
    } catch (err) {
      addToast({ title: 'Provisioning Failed', message: err.message, type: 'error' });
    }
  };

  const confirmAccountStatus = async () => {
    if (!accountAction) return;
    try {
      await bankingService.updateAccountStatus({
        actorId: profile.id,
        actorRole: profile.role,
        accountId: accountAction.account.id,
        newStatus: accountAction.nextStatus,
      });
      addToast({
        title: 'Account Updated',
        message: `Account ${accountAction.account.account_number} is now ${accountAction.nextStatus}.`,
        type: 'success',
      });
      setAccountAction(null);
      await loadData();
    } catch (err) {
      addToast({ title: 'Update Failed', message: err.message, type: 'error' });
    }
  };

  const handleBroadcastNotification = async (e) => {
    e.preventDefault();
    try {
      await bankingService.sendSystemNotification({
        actorId: profile.id,
        actorRole: profile.role,
        ...notifForm,
      });
      addToast({ title: 'Notification Sent', message: 'Alert delivered to selected recipients.', type: 'success' });
      setNotifForm({ targetProfileId: 'all_customers', title: '', message: '', category: 'system' });
      await loadData();
    } catch (err) {
      addToast({ title: 'Send Failed', message: err.message, type: 'error' });
    }
  };

  const downloadAdminCsvReport = () => {
    const headers = ['Account Number,Type,Owner,Balance,Status'];
    const rows = data.accounts.map(
      (a) => `${a.account_number},${a.account_type},"${a.owner_name || ''}",${a.balance},${a.status}`
    );
    const blob = new Blob([[...headers, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NOVA_BANK_Admin_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addToast({ title: 'Report Downloaded', message: 'Administrative CSV report exported.', type: 'info' });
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
      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="nova-card p-5">
              <p className="text-xs text-slate-500">Total Registered Customers</p>
              <p className="mt-2 text-2xl font-bold font-mono" data-testid="admin-total-customers">
                {data.customers.length}
              </p>
            </div>
            <div className="nova-card p-5">
              <p className="text-xs text-slate-500">Total Active Accounts</p>
              <p className="mt-2 text-2xl font-bold font-mono text-emerald-500">{activeAccountsCount}</p>
            </div>
            <div className="nova-card p-5">
              <p className="text-xs text-slate-500">Total Employees</p>
              <p className="mt-2 text-2xl font-bold font-mono">{data.employees.length}</p>
            </div>
            <div className="nova-card p-5">
              <p className="text-xs text-slate-500">Total Transactions</p>
              <p className="mt-2 text-2xl font-bold font-mono">
                {data.transactions.length}{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({formatCompactCurrency(totalVolume)})
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="nova-card p-6 lg:col-span-7">
              <h3 className="text-base font-bold">Liquidity by Account Type</h3>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={accountChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="type" stroke="#94A3B8" fontSize={12} />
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
                    <Bar dataKey="balance" name="Total Balance (INR)" fill="#10B981" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="nova-card p-6 lg:col-span-5 space-y-4">
              <h3 className="text-base font-bold">Compliance Snapshot</h3>
              <p className="text-xs text-slate-500">
                Pending flagged transactions requiring administrative decision:
              </p>
              <div className="rounded-xl bg-amber-500/10 p-4 text-amber-600 dark:text-amber-400">
                <p className="text-2xl font-bold font-mono">
                  {data.flaggedTransactions.filter((f) => f.review_status === 'pending_review').length}
                </p>
                <p className="text-xs mt-1">Items awaiting compliance review</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('compliance')}
                className="nova-btn-primary w-full text-xs"
              >
                Review Flagged Queue
              </button>
              <div className="rounded-xl border border-slate-200 p-3 text-[11px] text-slate-500 dark:border-[#1F2F4A]">
                Governance boundary: Administrators cannot modify Bank Owner permissions or appoint Admins.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMERS & ACCOUNT STATUS */}
      {activeTab === 'customers' && (
        <div className="nova-card p-6 space-y-4">
          <h3 className="text-lg font-bold">Customer & Bank Account Status Management</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1F2F4A]">
                <tr>
                  <th className="py-3 pr-4">Account Number</th>
                  <th className="py-3 pr-4">Account Holder</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4">Balance</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-[#1F2F4A]">
                {data.accounts.map((acct) => (
                  <tr key={acct.id}>
                    <td className="py-3 pr-4 font-mono font-semibold">{acct.account_number}</td>
                    <td className="py-3 pr-4">{acct.owner_name || acct.customer_code}</td>
                    <td className="py-3 pr-4">{acct.account_type}</td>
                    <td className="py-3 pr-4 font-mono font-bold">{formatCurrency(acct.balance)}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`nova-badge ${
                          acct.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : 'bg-rose-500/15 text-rose-500'
                        }`}
                      >
                        {acct.status}
                      </span>
                    </td>
                    <td className="py-3">
                      {acct.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => setAccountAction({ account: acct, nextStatus: 'frozen' })}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/20"
                        >
                          <Lock className="h-3 w-3" /> Freeze
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAccountAction({ account: acct, nextStatus: 'active' })}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-500 hover:bg-emerald-500/20"
                        >
                          <Unlock className="h-3 w-3" /> Activate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EMPLOYEES */}
      {activeTab === 'employees' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="nova-card p-6 lg:col-span-5">
            <h3 className="text-base font-bold">Provision New Employee</h3>
            <p className="mt-1 text-xs text-slate-500">
              Employees do not have public signup; only Admins or Owners may provision them.
            </p>
            <form onSubmit={handleProvisionEmployee} className="mt-4 space-y-3">
              <input
                type="text"
                value={empForm.fullName}
                onChange={(e) => setEmpForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Employee Full Name *"
                className="nova-input"
                required
              />
              <input
                type="email"
                value={empForm.email}
                onChange={(e) => setEmpForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Corporate Email *"
                className="nova-input"
                required
              />
              <input
                type="password"
                value={empForm.password}
                onChange={(e) => setEmpForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Initial Password (min 8 chars) *"
                className="nova-input"
                required
              />
              <input
                type="text"
                value={empForm.department}
                onChange={(e) => setEmpForm((p) => ({ ...p, department: e.target.value }))}
                placeholder="Department"
                className="nova-input"
              />
              <input
                type="text"
                value={empForm.branchName}
                onChange={(e) => setEmpForm((p) => ({ ...p, branchName: e.target.value }))}
                placeholder="Branch Name"
                className="nova-input"
              />
              <button type="submit" className="nova-btn-primary w-full">
                <UserPlus className="h-4 w-4" />
                Create Employee Account
              </button>
            </form>
          </div>

          <div className="nova-card p-6 lg:col-span-7 space-y-3">
            <h3 className="text-base font-bold">Active Bank Employees ({data.employees.length})</h3>
            {data.employees.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-[#1F2F4A]"
              >
                <div>
                  <p className="text-sm font-bold">{e.profile?.full_name || e.employee_code}</p>
                  <p className="text-xs text-slate-500">
                    {e.employee_code} • {e.department} • {e.branch_name}
                  </p>
                  <p className="text-xs text-slate-400">{e.profile?.email}</p>
                </div>
                <span className="nova-badge bg-emerald-500/15 text-emerald-500">
                  {e.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FLAGGED TRANSACTIONS */}
      {activeTab === 'compliance' && (
        <div className="nova-card p-6 space-y-4">
          <h3 className="text-lg font-bold">Suspicious Transaction Review Queue</h3>
          {data.flaggedTransactions.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">No flagged transactions.</p>
          ) : (
            <div className="space-y-3">
              {data.flaggedTransactions.map((f) => {
                const tx = data.transactions.find((t) => t.id === f.transaction_id);
                return (
                  <div
                    key={f.id}
                    className="rounded-xl border border-slate-200 p-4 dark:border-[#1F2F4A] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-rose-500">
                          {tx?.reference_id || f.transaction_id}
                        </span>
                        <p className="text-sm font-semibold">{f.reason}</p>
                        <p className="text-xs text-slate-500">
                          Severity: <strong className="uppercase">{f.severity}</strong> • Amount:{' '}
                          {tx ? formatCurrency(tx.amount) : '—'}
                        </p>
                      </div>
                      <span className="nova-badge bg-amber-500/15 text-amber-500 uppercase">
                        {f.review_status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {['cleared', 'escalated', 'confirmed_fraud'].map((decision) => (
                        <button
                          key={decision}
                          type="button"
                          onClick={async () => {
                            await bankingService.reviewFlaggedTransaction({
                              actorId: profile.id,
                              actorRole: profile.role,
                              flagId: f.id,
                              reviewStatus: decision,
                              reviewNotes: `Reviewed by ${profile.full_name}`,
                            });
                            addToast({
                              title: 'Compliance Updated',
                              message: `Flag marked as ${decision.replace('_', ' ')}.`,
                              type: 'success',
                            });
                            await loadData();
                          }}
                          className="nova-btn-secondary text-xs py-1.5 px-3"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {decision.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* REPORTS & NOTIFICATIONS */}
      {activeTab === 'reports' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="nova-card p-6 lg:col-span-5 space-y-4">
            <h3 className="text-base font-bold">Administrative Reports</h3>
            <p className="text-xs text-slate-500">
              Export account balances, status audits, and transaction summaries for compliance archiving.
            </p>
            <button type="button" onClick={downloadAdminCsvReport} className="nova-btn-primary w-full">
              <Download className="h-4 w-4" />
              Export Accounts CSV Report
            </button>
          </div>

          <div className="nova-card p-6 lg:col-span-7">
            <h3 className="text-base font-bold inline-flex items-center gap-2">
              <Bell className="h-4 w-4 text-emerald-500" />
              Manage & Broadcast Notifications
            </h3>
            <form onSubmit={handleBroadcastNotification} className="mt-4 space-y-3">
              <select
                value={notifForm.targetProfileId}
                onChange={(e) => setNotifForm((p) => ({ ...p, targetProfileId: e.target.value }))}
                className="nova-input"
              >
                <option value="all_customers">All Registered Customers</option>
                {data.customers.map((c) => (
                  <option key={c.profile_id} value={c.profile_id}>
                    {c.profile?.full_name} ({c.customer_code})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={notifForm.title}
                onChange={(e) => setNotifForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Notification Title *"
                className="nova-input"
                required
              />
              <textarea
                rows={3}
                value={notifForm.message}
                onChange={(e) => setNotifForm((p) => ({ ...p, message: e.target.value }))}
                placeholder="Message body..."
                className="nova-input"
                required
              />
              <button type="submit" className="nova-btn-primary">
                Send Notification
              </button>
            </form>
          </div>
        </div>
      )}

      {/* AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="nova-card p-6 space-y-4">
          <h3 className="text-lg font-bold">System Audit Logs</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1F2F4A]">
                <tr>
                  <th className="py-3 pr-4">Timestamp</th>
                  <th className="py-3 pr-4">Actor Role</th>
                  <th className="py-3 pr-4">Action</th>
                  <th className="py-3 pr-4">Target Table</th>
                  <th className="py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-[#1F2F4A]">
                {data.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 whitespace-nowrap">{formatDateTime(log.created_at)}</td>
                    <td className="py-2.5 pr-4 uppercase font-semibold text-emerald-500">{log.actor_role}</td>
                    <td className="py-2.5 pr-4 font-mono">{log.action}</td>
                    <td className="py-2.5 pr-4">{log.target_table}</td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-500">
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(accountAction)}
        title={`${accountAction?.nextStatus === 'frozen' ? 'Freeze' : 'Activate'} Bank Account`}
        message={`Are you sure you want to change account ${accountAction?.account?.account_number} status to ${accountAction?.nextStatus?.toUpperCase()}?`}
        confirmLabel="Confirm Status Change"
        variant={accountAction?.nextStatus === 'frozen' ? 'danger' : 'primary'}
        onConfirm={confirmAccountStatus}
        onCancel={() => setAccountAction(null)}
      />
    </DashboardLayout>
  );
}
