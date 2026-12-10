import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Activity,
  LifeBuoy,
  UserCircle,
  Search,
  Flag,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { DashboardSkeleton } from '../../components/SkeletonLoader';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { bankingService } from '../../services/bankingService';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const NAV_ITEMS = [
  { id: 'overview', label: 'Operations Overview', icon: LayoutDashboard },
  { id: 'customers', label: 'Customer Lookup', icon: Users },
  { id: 'transactions', label: 'Transaction Monitor', icon: Activity },
  { id: 'support', label: 'Customer Assistance', icon: LifeBuoy },
  { id: 'profile', label: 'Employee Profile', icon: UserCircle },
];

export function EmployeeDashboard() {
  const { profile } = useAuth();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    employee: null,
    customers: [],
    accounts: [],
    transactions: [],
    supportTickets: [],
    flaggedTransactions: [],
  });

  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [txSearch, setTxSearch] = useState('');

  // Flag modal state
  const [flagTarget, setFlagTarget] = useState(null);
  const [flagReason, setFlagReason] = useState('');
  const [flagSeverity, setFlagSeverity] = useState('medium');

  const loadData = useCallback(async () => {
    if (!profile?.id) return;
    try {
      const res = await bankingService.getEmployeeWorkspace(profile.id);
      setData(res);
      if (res.customers.length > 0) {
        setSelectedCustomer((prev) => prev || res.customers[0]);
      }
    } catch (err) {
      addToast({ title: 'Load Error', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [profile, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return data.customers;
    return data.customers.filter(
      (c) =>
        c.profiles?.full_name?.toLowerCase().includes(q) ||
        c.profiles?.email?.toLowerCase().includes(q) ||
        c.customer_code?.toLowerCase().includes(q) ||
        c.city?.toLowerCase().includes(q)
    );
  }, [data.customers, customerSearch]);

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    if (!q) return data.transactions;
    return data.transactions.filter(
      (t) =>
        t.reference_id?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.from_account_number?.includes(q) ||
        t.to_account_number?.includes(q)
    );
  }, [data.transactions, txSearch]);

  const flaggedTxIds = useMemo(
    () => new Set(data.flaggedTransactions.map((f) => f.transaction_id)),
    [data.flaggedTransactions]
  );

  const handleFlagSubmit = async (e) => {
    e.preventDefault();
    if (!flagTarget) return;
    try {
      await bankingService.flagTransaction({
        actorId: profile.id,
        actorRole: profile.role,
        transactionId: flagTarget.id,
        reason: flagReason,
        severity: flagSeverity,
      });
      addToast({
        title: 'Transaction Flagged',
        message: `Ref ${flagTarget.reference_id} escalated for administrative review.`,
        type: 'warning',
      });
      setFlagTarget(null);
      setFlagReason('');
      await loadData();
    } catch (err) {
      addToast({ title: 'Flag Failed', message: err.message, type: 'error' });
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
      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="nova-card p-6 bg-gradient-to-r from-[#0B1426] to-[#10263A] text-white border-[#1F2F4A]">
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
              Operations Staff • {data.employee?.employee_code || 'EMP'}
            </p>
            <h1 className="mt-1 text-2xl font-bold">Welcome, {profile?.full_name}</h1>
            <p className="mt-1 text-xs text-slate-300">
              {data.employee?.designation} • {data.employee?.branch_name}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="nova-card p-5">
              <p className="text-xs text-slate-500">Registered Customers</p>
              <p className="mt-2 text-2xl font-bold font-mono">{data.customers.length}</p>
            </div>
            <div className="nova-card p-5">
              <p className="text-xs text-slate-500">Monitored Accounts</p>
              <p className="mt-2 text-2xl font-bold font-mono">{data.accounts.length}</p>
            </div>
            <div className="nova-card p-5">
              <p className="text-xs text-slate-500">Open Support Cases</p>
              <p className="mt-2 text-2xl font-bold font-mono text-amber-500">
                {data.supportTickets.filter((s) => s.status !== 'resolved' && s.status !== 'closed').length}
              </p>
            </div>
            <div className="nova-card p-5">
              <p className="text-xs text-slate-500">Flagged Transactions</p>
              <p className="mt-2 text-2xl font-bold font-mono text-rose-500">
                {data.flaggedTransactions.length}
              </p>
            </div>
          </div>

          <div className="nova-card p-6">
            <h3 className="text-base font-bold">Recent Customer Assistance Queue</h3>
            <div className="mt-4 space-y-3">
              {data.supportTickets.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col gap-2 rounded-xl border border-slate-200 p-4 dark:border-[#1F2F4A] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-xs font-mono text-emerald-500">{t.ticket_number} • {t.customer_name}</p>
                    <p className="text-sm font-semibold">{t.subject}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('support')}
                    className="nova-btn-secondary text-xs"
                  >
                    Manage Case
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER LOOKUP */}
      {activeTab === 'customers' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="nova-card p-6 lg:col-span-6 space-y-4">
            <h3 className="text-base font-bold">Customer Directory Lookup</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search by customer name, email, code, or city..."
                className="nova-input pl-9"
              />
            </div>

            <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
              {filteredCustomers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCustomer(c)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                    selectedCustomer?.id === c.id
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-[#1F2F4A] dark:hover:bg-[#162238]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">{c.profiles?.full_name}</span>
                    <span className="font-mono text-xs text-emerald-500">{c.customer_code}</span>
                  </div>
                  <p className="text-xs text-slate-500">{c.profiles?.email} • {c.city}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="nova-card p-6 lg:col-span-6">
            {selectedCustomer ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-emerald-500">Customer Profile View</span>
                    <h3 className="text-lg font-bold">{selectedCustomer.profiles?.full_name}</h3>
                  </div>
                  <span className="nova-badge bg-emerald-500/15 text-emerald-500 uppercase">
                    KYC: {selectedCustomer.kyc_status}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-[#0B1426]">
                  <div>
                    <dt className="text-slate-500">Customer Code</dt>
                    <dd className="font-mono font-semibold">{selectedCustomer.customer_code}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Phone</dt>
                    <dd>{selectedCustomer.profiles?.phone || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">City</dt>
                    <dd>{selectedCustomer.city || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Status</dt>
                    <dd className="capitalize">{selectedCustomer.profiles?.status}</dd>
                  </div>
                </dl>

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Associated Bank Accounts
                  </h4>
                  <div className="space-y-2">
                    {(selectedCustomer.accounts || []).map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-[#1F2F4A]"
                      >
                        <div>
                          <p className="font-mono font-bold">{a.account_number}</p>
                          <p className="text-slate-500">{a.account_type} • Status: {a.status}</p>
                        </div>
                        <span className="font-mono font-bold">{formatCurrency(a.balance)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="py-12 text-center text-xs text-slate-500">Select a customer to view details.</p>
            )}
          </div>
        </div>
      )}

      {/* TRANSACTION MONITOR */}
      {activeTab === 'transactions' && (
        <div className="nova-card p-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-bold">Transaction Monitoring & Compliance Flagging</h3>
              <p className="text-xs text-slate-500">
                Inspect live ledger activity and flag suspicious transfers for Admin review.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                placeholder="Search reference or account..."
                className="nova-input pl-9"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1F2F4A]">
                <tr>
                  <th className="py-3 pr-4">Timestamp</th>
                  <th className="py-3 pr-4">Reference ID</th>
                  <th className="py-3 pr-4">Description</th>
                  <th className="py-3 pr-4">Amount</th>
                  <th className="py-3">Compliance Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-[#1F2F4A]">
                {filteredTransactions.map((tx) => {
                  const alreadyFlagged = flaggedTxIds.has(tx.id);
                  return (
                    <tr key={tx.id}>
                      <td className="py-3 pr-4 whitespace-nowrap">{formatDateTime(tx.created_at)}</td>
                      <td className="py-3 pr-4 font-mono">{tx.reference_id}</td>
                      <td className="py-3 pr-4">{tx.description}</td>
                      <td className="py-3 pr-4 font-mono font-bold">{formatCurrency(tx.amount)}</td>
                      <td className="py-3">
                        {alreadyFlagged ? (
                          <span className="nova-badge bg-amber-500/15 text-amber-500">
                            <AlertTriangle className="h-3 w-3" />
                            Flagged
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setFlagTarget(tx)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/20"
                          >
                            <Flag className="h-3 w-3" />
                            Flag Suspicious
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {flagTarget && (
            <form
              onSubmit={handleFlagSubmit}
              className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 space-y-3"
            >
              <h4 className="text-sm font-bold">
                Flag Transaction: <span className="font-mono">{flagTarget.reference_id}</span>
              </h4>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder="Reason for compliance escalation..."
                  className="nova-input sm:col-span-2"
                  required
                />
                <select
                  value={flagSeverity}
                  onChange={(e) => setFlagSeverity(e.target.value)}
                  className="nova-input"
                >
                  <option value="low">Low Severity</option>
                  <option value="medium">Medium Severity</option>
                  <option value="high">High Severity</option>
                  <option value="critical">Critical Severity</option>
                </select>
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setFlagTarget(null)} className="nova-btn-secondary text-xs">
                  Cancel
                </button>
                <button type="submit" className="nova-btn-primary text-xs">
                  Submit Compliance Flag
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* CUSTOMER ASSISTANCE */}
      {activeTab === 'support' && (
        <div className="nova-card p-6 space-y-4">
          <h3 className="text-lg font-bold">Customer Assistance & Support Cases</h3>
          <div className="space-y-3">
            {data.supportTickets.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 p-4 dark:border-[#1F2F4A] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-emerald-500">{t.ticket_number}</span>
                    <h4 className="text-sm font-bold">{t.subject}</h4>
                    <p className="text-xs text-slate-500">Customer: {t.customer_name}</p>
                  </div>
                  <span className="nova-badge bg-cyan-500/15 text-cyan-500 uppercase">{t.status}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{t.description}</p>
                <div className="flex flex-wrap gap-2">
                  {['in_progress', 'resolved'].map((nextStatus) => (
                    <button
                      key={nextStatus}
                      type="button"
                      disabled={t.status === nextStatus}
                      onClick={async () => {
                        await bankingService.updateSupportTicket({
                          actorId: profile.id,
                          actorRole: profile.role,
                          ticketId: t.id,
                          status: nextStatus,
                          resolutionNotes: `Updated to ${nextStatus} by ${profile.full_name}`,
                        });
                        addToast({ title: 'Ticket Updated', message: `Marked ${t.ticket_number} as ${nextStatus}.`, type: 'success' });
                        await loadData();
                      }}
                      className="nova-btn-secondary text-xs py-1.5 px-3"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark {nextStatus.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EMPLOYEE PROFILE */}
      {activeTab === 'profile' && (
        <div className="nova-card max-w-xl p-6 space-y-4">
          <h3 className="text-lg font-bold">Employee Profile</h3>
          <dl className="space-y-3 text-xs">
            <div className="flex justify-between border-b border-slate-200 pb-2 dark:border-[#1F2F4A]">
              <dt className="text-slate-500">Full Name</dt>
              <dd className="font-semibold">{profile?.full_name}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-200 pb-2 dark:border-[#1F2F4A]">
              <dt className="text-slate-500">Employee ID</dt>
              <dd className="font-mono font-semibold">{data.employee?.employee_code || 'EMP-2041'}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-200 pb-2 dark:border-[#1F2F4A]">
              <dt className="text-slate-500">Department</dt>
              <dd>{data.employee?.department || 'Retail & Compliance'}</dd>
            </div>
            <div className="flex justify-between border-b border-slate-200 pb-2 dark:border-[#1F2F4A]">
              <dt className="text-slate-500">Branch</dt>
              <dd>{data.employee?.branch_name || 'Bengaluru Indiranagar'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Access Scope</dt>
              <dd className="text-amber-500 font-semibold">Restricted (No Admin/Owner privileges)</dd>
            </div>
          </dl>
        </div>
      )}
    </DashboardLayout>
  );
}
