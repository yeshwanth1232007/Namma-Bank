import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Send,
  History,
  CreditCard,
  Users,
  Bell,
  UserCircle,
  ArrowUpRight,
  ArrowDownLeft,
  Download,
  Search,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Copy,
  LifeBuoy,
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
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { bankingService } from '../../services/bankingService';
import {
  formatCurrency,
  formatDateTime,
  generateIdempotencyKey,
  maskAccountNumber,
} from '../../utils/formatters';
import { downloadAccountStatementPDF } from '../../utils/statementGenerator';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transfer', label: 'Transfer Money', icon: Send },
  { id: 'transactions', label: 'Transactions', icon: History },
  { id: 'accounts', label: 'My Accounts', icon: CreditCard },
  { id: 'beneficiaries', label: 'Beneficiaries', icon: Users },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'My Profile', icon: UserCircle },
  { id: 'support', label: 'Help & Support', icon: LifeBuoy },
];

export function CustomerDashboard() {
  const { profile, refreshSession } = useAuth();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState({
    customer: null,
    accounts: [],
    transactions: [],
    beneficiaries: [],
    notifications: [],
    supportTickets: [],
  });

  // Transfer form state
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountNumber, setToAccountNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());
  const [transferError, setTransferError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [transactionPin, setTransactionPin] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [lastReceipt, setLastReceipt] = useState(null);

  // Transaction search/filter
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');

  // Beneficiary form
  const [benForm, setBenForm] = useState({
    beneficiaryName: '',
    accountNumber: '',
    bankName: 'Namma Bank 🤝',
    ifscCode: 'NOVA0001042',
    nickname: '',
  });
  const [benDeleteTarget, setBenDeleteTarget] = useState(null);

  // Profile & support form
  const [profForm, setProfForm] = useState({ fullName: '', phone: '', city: '', address: '' });
  const [ticketForm, setTicketForm] = useState({ subject: '', description: '', priority: 'medium' });

  const loadWorkspace = useCallback(async () => {
    if (!profile?.id) return;
    try {
      const data = await bankingService.getCustomerWorkspace(profile.id);
      setWorkspace(data);
      setFromAccountId((prev) => prev || data.accounts[0]?.id || '');
      setProfForm({
        fullName: profile.full_name || '',
        phone: profile.phone || '',
        city: data.customer?.city || '',
        address: data.customer?.address || '',
      });
    } catch (err) {
      addToast({ title: 'Failed to load data', message: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [profile, addToast]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const totalBalance = useMemo(
    () => workspace.accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [workspace.accounts]
  );

  const accountIdSet = useMemo(
    () => new Set(workspace.accounts.map((a) => a.id)),
    [workspace.accounts]
  );

  const unreadCount = useMemo(
    () => workspace.notifications.filter((n) => !n.is_read).length,
    [workspace.notifications]
  );

  // Chart data derived from transactions + baseline months for clean trend
  const analyticsData = useMemo(() => {
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const base = {
      Jul: { month: 'Jul', income: 92000, expense: 34500 },
      Aug: { month: 'Aug', income: 98000, expense: 41200 },
      Sep: { month: 'Sep', income: 105000, expense: 38900 },
      Oct: { month: 'Oct', income: 110000, expense: 46000 },
      Nov: { month: 'Nov', income: 0, expense: 0 },
      Dec: { month: 'Dec', income: 0, expense: 0 },
    };

    workspace.transactions.forEach((tx) => {
      const d = new Date(tx.created_at);
      const m = d.toLocaleString('en-US', { month: 'short' });
      const key = base[m] ? m : 'Dec';
      const isCredit = accountIdSet.has(tx.to_account_id) && !accountIdSet.has(tx.from_account_id);
      const isDebit = accountIdSet.has(tx.from_account_id);
      if (isCredit) base[key].income += Number(tx.amount);
      else if (isDebit) base[key].expense += Number(tx.amount);
    });

    return months.map((m) => base[m]);
  }, [workspace.transactions, accountIdSet]);

  const filteredTransactions = useMemo(() => {
    return workspace.transactions.filter((tx) => {
      const isOutgoing = accountIdSet.has(tx.from_account_id);
      const isIncoming = accountIdSet.has(tx.to_account_id);
      const direction = isOutgoing && !isIncoming ? 'debit' : isIncoming && !isOutgoing ? 'credit' : 'transfer';

      if (typeFilter !== 'all' && direction !== typeFilter && tx.transaction_type !== typeFilter) {
        return false;
      }
      if (
        accountFilter !== 'all' &&
        tx.from_account_id !== accountFilter &&
        tx.to_account_id !== accountFilter
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          tx.reference_id?.toLowerCase().includes(q) ||
          tx.description?.toLowerCase().includes(q) ||
          tx.category?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [workspace.transactions, accountIdSet, typeFilter, accountFilter, searchQuery]);

  const selectedSourceAccount = workspace.accounts.find((a) => a.id === fromAccountId);

  const handleTransferSubmit = (e) => {
    e.preventDefault();
    setTransferError('');

    const num = Number(amount);
    if (!fromAccountId) {
      setTransferError('Please select a source bank account.');
      return;
    }
    if (!toAccountNumber.trim()) {
      setTransferError('Please select a beneficiary or enter a valid recipient account number.');
      return;
    }
    if (Number.isNaN(num) || num <= 0) {
      setTransferError('Transfer amount must be greater than zero.');
      return;
    }
    if (selectedSourceAccount && num > Number(selectedSourceAccount.balance)) {
      setTransferError(
        `Insufficient balance. Available balance is ${formatCurrency(selectedSourceAccount.balance)}.`
      );
      return;
    }
    if (selectedSourceAccount && selectedSourceAccount.account_number === toAccountNumber.trim()) {
      setTransferError('Cannot transfer funds to the same source account.');
      return;
    }

    setTransactionPin('');
    setConfirmOpen(true);
  };

  const confirmExecuteTransfer = async () => {
    setTransferring(true);
    setTransferError('');
    try {
      const result = await bankingService.executeTransfer({
        profileId: profile.id,
        fromAccountId,
        toAccountNumber: toAccountNumber.trim(),
        amount: Number(amount),
        description: description.trim() || 'Online Fund Transfer',
        idempotencyKey,
        pin: transactionPin,
      });

      setLastReceipt({
        ...result,
        toAccountNumber: toAccountNumber.trim(),
        fromAccountNumber: selectedSourceAccount?.account_number,
        description: description.trim() || 'Online Fund Transfer',
        timestamp: new Date().toISOString(),
      });

      addToast({
        title: result.duplicate ? 'Duplicate Transfer Prevented' : 'Transfer Successful',
        message: `Ref ${result.reference_id} • ${formatCurrency(result.amount)} processed.`,
        type: 'success',
      });

      setAmount('');
      setDescription('');
      setTransactionPin('');
      setIdempotencyKey(generateIdempotencyKey());
      setConfirmOpen(false);
      await loadWorkspace();
    } catch (err) {
      setTransferError(err.message || 'Transfer failed.');
      addToast({ title: 'Transfer Failed', message: err.message, type: 'error' });
    } finally {
      setTransferring(false);
    }
  };

  const handleAddBeneficiary = async (e) => {
    e.preventDefault();
    try {
      await bankingService.addBeneficiary({
        customerId: workspace.customer.id,
        ...benForm,
      });
      addToast({ title: 'Beneficiary Added', message: `${benForm.beneficiaryName} saved.`, type: 'success' });
      setBenForm({ beneficiaryName: '', accountNumber: '', bankName: 'Namma Bank 🤝', ifscCode: 'NOVA0001042', nickname: '' });
      await loadWorkspace();
    } catch (err) {
      addToast({ title: 'Could not add beneficiary', message: err.message, type: 'error' });
    }
  };

  const handleDeleteBeneficiary = async () => {
    if (!benDeleteTarget) return;
    try {
      await bankingService.deleteBeneficiary(benDeleteTarget.id);
      addToast({ title: 'Beneficiary Removed', message: benDeleteTarget.beneficiary_name, type: 'info' });
      setBenDeleteTarget(null);
      await loadWorkspace();
    } catch (err) {
      addToast({ title: 'Error', message: err.message, type: 'error' });
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await bankingService.updateCustomerProfile({
        profileId: profile.id,
        customerId: workspace.customer.id,
        ...profForm,
      });
      await refreshSession();
      await loadWorkspace();
      addToast({ title: 'Profile Updated', message: 'Your customer details have been saved.', type: 'success' });
    } catch (err) {
      addToast({ title: 'Update Failed', message: err.message, type: 'error' });
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    try {
      await bankingService.createSupportTicket({
        customerId: workspace.customer.id,
        ...ticketForm,
      });
      setTicketForm({ subject: '', description: '', priority: 'medium' });
      await loadWorkspace();
      addToast({ title: 'Support Ticket Submitted', message: 'An employee specialist will review it shortly.', type: 'success' });
    } catch (err) {
      addToast({ title: 'Submission Failed', message: err.message, type: 'error' });
    }
  };

  const primaryAccount = workspace.accounts[0];

  if (loading) {
    return (
      <DashboardLayout navItems={NAV_ITEMS} activeTab={activeTab} onSelectTab={setActiveTab}>
        <DashboardSkeleton />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      unreadCount={unreadCount}
      headerActions={
        <button
          type="button"
          onClick={() => setActiveTab('transfer')}
          className="nova-btn-primary text-xs px-3.5 py-2"
        >
          <Send className="h-3.5 w-3.5" />
          Quick Transfer
        </button>
      }
    >
      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Welcome Banner */}
          <div className="nova-card relative overflow-hidden p-6 sm:p-7 bg-gradient-to-br from-[#0B1426] via-[#111B2E] to-[#0E2A32] text-white border-[#1F2F4A]">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Welcome back, {profile?.full_name}
                </p>
                <h1 className="mt-1 text-3xl font-extrabold tracking-tight font-mono sm:text-4xl" data-testid="total-balance">
                  {formatCurrency(totalBalance)}
                </h1>
                <p className="mt-1.5 text-xs text-slate-300">
                  Total Combined Balance across {workspace.accounts.length} Namma Bank 🤝{' '}
                  {workspace.accounts.length === 1 ? 'account' : 'accounts'} • Customer ID:{' '}
                  <span className="font-mono text-emerald-300">{workspace.customer?.customer_code}</span>
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('transfer')}
                  className="nova-btn-primary"
                >
                  <Send className="h-4 w-4" />
                  Transfer Funds
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadAccountStatementPDF({
                      customer: { ...workspace.customer, full_name: profile?.full_name },
                      account: primaryAccount,
                      transactions: workspace.transactions,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/20 transition-colors"
                >
                  <Download className="h-4 w-4" />
                  Download Statement
                </button>
              </div>
            </div>
          </div>

          {/* Account Summary Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {workspace.accounts.map((acct) => (
              <div key={acct.id} className="nova-card-hover p-5">
                <div className="flex items-center justify-between">
                  <span className="nova-badge bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    {acct.account_type} Account
                  </span>
                  <span
                    className={`nova-badge ${
                      acct.status === 'active'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {acct.status.toUpperCase()}
                  </span>
                </div>
                <p className="mt-4 text-2xl font-bold font-mono text-slate-900 dark:text-white">
                  {formatCurrency(acct.balance)}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono">A/C: {acct.account_number}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(acct.account_number);
                      addToast({ title: 'Copied', message: `Account ${acct.account_number} copied.`, type: 'info' });
                    }}
                    className="inline-flex items-center gap-1 hover:text-emerald-500"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Analytics Chart + Recent Transactions */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="nova-card p-6 lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Income vs Expenditure
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    6-month simulated cashflow overview (INR)
                  </p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analyticsData}>
                    <defs>
                      <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="month" stroke="#94A3B8" fontSize={12} />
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
                    <Area type="monotone" dataKey="income" name="Income" stroke="#10B981" fill="url(#incomeGrad)" strokeWidth={2} isAnimationActive={false} />
                    <Area type="monotone" dataKey="expense" name="Expenditure" stroke="#06B6D4" fill="url(#expenseGrad)" strokeWidth={2} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="nova-card p-6 lg:col-span-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Recent Transactions
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('transactions')}
                  className="text-xs font-semibold text-emerald-500 hover:underline"
                >
                  View All
                </button>
              </div>
              {workspace.transactions.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">No transactions recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {workspace.transactions.slice(0, 5).map((tx) => {
                    const isOutgoing = accountIdSet.has(tx.from_account_id) && !accountIdSet.has(tx.to_account_id);
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-slate-50/70 px-3.5 py-2.5 dark:border-[#1F2F4A] dark:bg-[#0B1426]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              isOutgoing
                                ? 'bg-rose-500/10 text-rose-500'
                                : 'bg-emerald-500/10 text-emerald-500'
                            }`}
                          >
                            {isOutgoing ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {tx.description}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              {tx.reference_id}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`ml-3 shrink-0 font-mono text-xs font-bold ${
                            isOutgoing ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isOutgoing ? '-' : '+'}
                          {formatCurrency(tx.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TRANSFER MONEY TAB */}
      {activeTab === 'transfer' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="nova-card p-6 lg:col-span-7">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Send Money</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Atomic, idempotent intra-bank transfer with instant balance verification.
            </p>

            {transferError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{transferError}</span>
              </div>
            )}

            <form onSubmit={handleTransferSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label htmlFor="tx-source" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Source Account
                </label>
                <select
                  id="tx-source"
                  value={fromAccountId}
                  onChange={(e) => setFromAccountId(e.target.value)}
                  className="nova-input mt-1.5"
                >
                  {workspace.accounts.map((acct) => (
                    <option key={acct.id} value={acct.id}>
                      {acct.account_type} — {acct.account_number} (Avail: {formatCurrency(acct.balance)})
                    </option>
                  ))}
                </select>
              </div>

              {workspace.beneficiaries.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Quick Select Saved Beneficiary
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {workspace.beneficiaries.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setToAccountNumber(b.account_number)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                          toAccountNumber === b.account_number
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-500/40 dark:border-[#243656] dark:bg-[#0B1426] dark:text-slate-300'
                        }`}
                      >
                        {b.beneficiary_name} ({maskAccountNumber(b.account_number)})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="tx-recipient" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Recipient Account Number *
                </label>
                <input
                  id="tx-recipient"
                  type="text"
                  value={toAccountNumber}
                  onChange={(e) => setToAccountNumber(e.target.value)}
                  placeholder="e.g., 409100020001"
                  className="nova-input mt-1.5 font-mono"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Demo sample recipient accounts: 409100020001 (Priya Sharma), 409100030001 (Rohan Kapoor)
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="tx-amount" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Amount (INR) *
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="5000.00"
                    className="nova-input mt-1.5 font-mono"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="tx-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Description / Remarks
                  </label>
                  <input
                    id="tx-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g., Monthly Rent"
                    className="nova-input mt-1.5"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-slate-100/80 px-3.5 py-2.5 text-[11px] text-slate-500 dark:bg-[#0B1426] dark:text-slate-400 flex items-center justify-between">
                <span>Idempotency Key:</span>
                <span className="font-mono">{idempotencyKey.slice(0, 22)}...</span>
              </div>

              <button type="submit" data-testid="transfer-submit" className="nova-btn-primary w-full py-2.5">
                <Send className="h-4 w-4" />
                Review & Transfer Funds
              </button>
            </form>
          </div>

          {/* Receipt / Guidance Panel */}
          <div className="space-y-6 lg:col-span-5">
            {lastReceipt ? (
              <div className="nova-card p-6 border-emerald-500/40" data-testid="transfer-receipt">
                <div className="flex items-center gap-3 text-emerald-500">
                  <CheckCircle2 className="h-6 w-6" />
                  <div>
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">
                      Transfer Receipt
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lastReceipt.duplicate ? 'Idempotent Replay Prevented' : 'Transaction Completed'}
                    </p>
                  </div>
                </div>
                <dl className="mt-5 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Reference ID</dt>
                    <dd className="font-mono font-bold text-slate-900 dark:text-white">{lastReceipt.reference_id}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Amount</dt>
                    <dd className="font-mono font-bold text-emerald-500">{formatCurrency(lastReceipt.amount)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">From Account</dt>
                    <dd className="font-mono">{lastReceipt.fromAccountNumber}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">To Account</dt>
                    <dd className="font-mono">{lastReceipt.toAccountNumber}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Updated Sender Balance</dt>
                    <dd className="font-mono font-semibold">{formatCurrency(lastReceipt.balance_after_sender)}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div className="nova-card p-6">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Transfer Security</h4>
                <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                  <li>Sender and receiver balances update inside a single atomic transaction.</li>
                  <li>Each transfer attempt binds to a unique idempotency key to prevent duplicate execution.</li>
                  <li>Negative, zero, frozen-account, and insufficient-balance transfers are strictly blocked.</li>
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRANSACTIONS TAB */}
      {activeTab === 'transactions' && (
        <div className="nova-card p-6 space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Transaction History</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Search by reference ID, description, or filter by account & direction.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                downloadAccountStatementPDF({
                  customer: { ...workspace.customer, full_name: profile?.full_name },
                  account:
                    accountFilter === 'all'
                      ? primaryAccount
                      : workspace.accounts.find((a) => a.id === accountFilter),
                  transactions: filteredTransactions,
                })
              }
              className="nova-btn-secondary text-xs"
            >
              <Download className="h-4 w-4" />
              Export PDF Statement
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search description or reference..."
                className="nova-input pl-9"
                aria-label="Search transactions"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="nova-input"
              aria-label="Filter by transaction type"
            >
              <option value="all">All Types</option>
              <option value="credit">Credits Only</option>
              <option value="debit">Debits Only</option>
              <option value="transfer">Transfers</option>
            </select>
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="nova-input"
              aria-label="Filter by account"
            >
              <option value="all">All Accounts</option>
              {workspace.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.account_type} ({a.account_number})
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-[#1F2F4A] dark:text-slate-400">
                <tr>
                  <th className="py-3 pr-4 font-semibold">Date</th>
                  <th className="py-3 pr-4 font-semibold">Reference ID</th>
                  <th className="py-3 pr-4 font-semibold">Description</th>
                  <th className="py-3 pr-4 font-semibold">Category</th>
                  <th className="py-3 pr-4 font-semibold">Amount</th>
                  <th className="py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-[#1F2F4A]">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No matching transactions found.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => {
                    const isOutgoing =
                      accountIdSet.has(tx.from_account_id) && !accountIdSet.has(tx.to_account_id);
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/80 dark:hover:bg-[#162238]/50">
                        <td className="py-3 pr-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {formatDateTime(tx.created_at)}
                        </td>
                        <td className="py-3 pr-4 font-mono text-slate-700 dark:text-slate-200">
                          {tx.reference_id}
                        </td>
                        <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white">
                          {tx.description}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="nova-badge bg-slate-200/70 text-slate-700 dark:bg-[#162238] dark:text-slate-300">
                            {tx.category}
                          </span>
                        </td>
                        <td
                          className={`py-3 pr-4 font-mono font-bold whitespace-nowrap ${
                            isOutgoing ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isOutgoing ? '-' : '+'}
                          {formatCurrency(tx.amount)}
                        </td>
                        <td className="py-3">
                          <span className="nova-badge bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            {tx.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ACCOUNTS TAB */}
      {activeTab === 'accounts' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {workspace.accounts.map((acct) => (
            <div key={acct.id} className="nova-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
                    {acct.account_type} Account
                  </span>
                  <h3 className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-white">
                    {acct.account_number}
                  </h3>
                </div>
                <span
                  className={`nova-badge ${
                    acct.status === 'active'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/15 text-rose-500'
                  }`}
                >
                  {acct.status.toUpperCase()}
                </span>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0B1426]">
                <p className="text-xs text-slate-500 dark:text-slate-400">Available Balance</p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-slate-900 dark:text-white">
                  {formatCurrency(acct.balance)}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-slate-500">IFSC Code</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white">{acct.ifsc_code}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Daily Transfer Limit</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white">
                    {formatCurrency(acct.daily_transfer_limit)}
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={() =>
                  downloadAccountStatementPDF({
                    customer: { ...workspace.customer, full_name: profile?.full_name },
                    account: acct,
                    transactions: workspace.transactions.filter(
                      (t) => t.from_account_id === acct.id || t.to_account_id === acct.id
                    ),
                  })
                }
                className="nova-btn-secondary w-full text-xs"
              >
                <Download className="h-4 w-4" />
                Download PDF Statement
              </button>
            </div>
          ))}
        </div>
      )}

      {/* BENEFICIARIES TAB */}
      {activeTab === 'beneficiaries' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="nova-card p-6 lg:col-span-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Add New Beneficiary</h3>
            <form onSubmit={handleAddBeneficiary} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold">Beneficiary Name *</label>
                <input
                  type="text"
                  value={benForm.beneficiaryName}
                  onChange={(e) => setBenForm((p) => ({ ...p, beneficiaryName: e.target.value }))}
                  placeholder="e.g., Priya Sharma"
                  className="nova-input mt-1"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Account Number *</label>
                <input
                  type="text"
                  value={benForm.accountNumber}
                  onChange={(e) => setBenForm((p) => ({ ...p, accountNumber: e.target.value }))}
                  placeholder="e.g., 409100020001"
                  className="nova-input mt-1 font-mono"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold">Bank Name</label>
                  <input
                    type="text"
                    value={benForm.bankName}
                    onChange={(e) => setBenForm((p) => ({ ...p, bankName: e.target.value }))}
                    className="nova-input mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold">IFSC Code</label>
                  <input
                    type="text"
                    value={benForm.ifscCode}
                    onChange={(e) => setBenForm((p) => ({ ...p, ifscCode: e.target.value }))}
                    className="nova-input mt-1 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold">Nickname</label>
                <input
                  type="text"
                  value={benForm.nickname}
                  onChange={(e) => setBenForm((p) => ({ ...p, nickname: e.target.value }))}
                  placeholder="Optional label"
                  className="nova-input mt-1"
                />
              </div>
              <button type="submit" className="nova-btn-primary w-full">
                <Plus className="h-4 w-4" />
                Save Beneficiary
              </button>
            </form>
          </div>

          <div className="nova-card p-6 lg:col-span-7">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Saved Beneficiaries ({workspace.beneficiaries.length})
            </h3>
            <div className="mt-4 space-y-3">
              {workspace.beneficiaries.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">No saved beneficiaries yet.</p>
              ) : (
                workspace.beneficiaries.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-[#1F2F4A] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {b.beneficiary_name}{' '}
                        {b.nickname && (
                          <span className="text-xs font-normal text-slate-500">({b.nickname})</span>
                        )}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {b.account_number} • {b.bank_name} ({b.ifsc_code})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setToAccountNumber(b.account_number);
                          setActiveTab('transfer');
                        }}
                        className="nova-btn-primary px-3 py-1.5 text-xs"
                      >
                        Send Money
                      </button>
                      <button
                        type="button"
                        onClick={() => setBenDeleteTarget(b)}
                        className="rounded-xl border border-rose-200 p-2 text-rose-500 hover:bg-rose-50 dark:border-rose-500/20 dark:hover:bg-rose-500/10"
                        aria-label={`Remove ${b.beneficiary_name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS TAB */}
      {activeTab === 'notifications' && (
        <div className="nova-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Notification Centre</h3>
            <span className="text-xs text-slate-500">{unreadCount} unread</span>
          </div>
          {workspace.notifications.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">You are all caught up.</p>
          ) : (
            <div className="space-y-3">
              {workspace.notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                    n.is_read
                      ? 'border-slate-200/70 bg-slate-50/40 dark:border-[#1F2F4A] dark:bg-[#0B1426]/60'
                      : 'border-emerald-500/40 bg-emerald-500/5'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="nova-badge bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 uppercase text-[10px]">
                        {n.category}
                      </span>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.created_at)}</p>
                  </div>
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={async () => {
                        await bankingService.markNotificationRead(n.id);
                        await loadWorkspace();
                      }}
                      className="nova-btn-secondary text-xs shrink-0"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PROFILE & SUPPORT TAB */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="nova-card p-6 lg:col-span-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Profile Management</h3>
            <p className="mt-1 text-xs text-slate-500">
              KYC Status:{' '}
              <span className="font-semibold uppercase text-emerald-500">
                {workspace.customer?.kyc_status || 'verified'}
              </span>
            </p>
            <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold">Full Name</label>
                <input
                  type="text"
                  value={profForm.fullName}
                  onChange={(e) => setProfForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="nova-input mt-1"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold">Phone</label>
                  <input
                    type="text"
                    value={profForm.phone}
                    onChange={(e) => setProfForm((p) => ({ ...p, phone: e.target.value }))}
                    className="nova-input mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold">City</label>
                  <input
                    type="text"
                    value={profForm.city}
                    onChange={(e) => setProfForm((p) => ({ ...p, city: e.target.value }))}
                    className="nova-input mt-1"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold">Address</label>
                <input
                  type="text"
                  value={profForm.address}
                  onChange={(e) => setProfForm((p) => ({ ...p, address: e.target.value }))}
                  className="nova-input mt-1"
                />
              </div>
              <button type="submit" className="nova-btn-primary">
                Save Profile Changes
              </button>
            </form>
          </div>

        </div>
      )}

      {activeTab === 'support' && (
        <div className="space-y-5">
          <div className="nova-card border-emerald-500/20 bg-gradient-to-r from-emerald-500/5 to-teal-500/5 p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-600 dark:text-emerald-400"><LifeBuoy className="h-5 w-5" /></div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">How can we help?</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Send a support request and track its progress here. For your security, never include your password, PIN, card CVV, or one-time passcode in a ticket.</p>
              </div>
            </div>
          </div>
          <div className="nova-card p-6 lg:col-span-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                <LifeBuoy className="h-4 w-4 text-emerald-500" />
                Customer Support Desk
              </h3>
              <form onSubmit={handleCreateTicket} className="mt-4 space-y-3">
                <input
                  type="text"
                  value={ticketForm.subject}
                  onChange={(e) => setTicketForm((p) => ({ ...p, subject: e.target.value }))}
                  placeholder="Ticket subject (e.g., Debit Card Pin Reset)"
                  className="nova-input"
                  required
                />
                <textarea
                  rows={3}
                  value={ticketForm.description}
                  onChange={(e) => setTicketForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe how Namma Bank 🤝 operations can help..."
                  className="nova-input"
                  required
                />
                <div className="flex items-center justify-between gap-3">
                  <select
                    value={ticketForm.priority}
                    onChange={(e) => setTicketForm((p) => ({ ...p, priority: e.target.value }))}
                    className="nova-input w-40"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                  </select>
                  <button type="submit" className="nova-btn-secondary">
                    Submit Ticket
                  </button>
                </div>
              </form>
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-[#1F2F4A]">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                My Support Tickets ({workspace.supportTickets.length})
              </h4>
              <div className="mt-2.5 space-y-2">
                {workspace.supportTickets.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 p-3 text-xs dark:border-[#1F2F4A]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-emerald-500">{t.ticket_number}</span>
                      <span className="nova-badge bg-slate-200/70 dark:bg-[#162238] uppercase text-[10px]">
                        {t.status}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-slate-900 dark:text-white">{t.subject}</p>
                    {t.resolution_notes && (
                      <p className="mt-1 text-slate-500">Note: {t.resolution_notes}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialogs */}
      {confirmOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
          <form onSubmit={(event) => { event.preventDefault(); confirmExecuteTransfer(); }} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-[#243656] dark:bg-[#111B2E]">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Confirm Money Transfer</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Send {formatCurrency(amount || 0)} to account {toAccountNumber}.</p>
            <label htmlFor="transfer-transaction-pin" className="mt-5 block text-xs font-semibold text-slate-700 dark:text-slate-200">Transaction PIN</label>
            <input id="transfer-transaction-pin" type="password" inputMode="numeric" maxLength={6} value={transactionPin} onChange={(event) => setTransactionPin(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter your 4–6 digit PIN" className="nova-input mt-1.5" required />
            {transferError && <p role="alert" className="mt-2 text-xs text-rose-500">{transferError}</p>}
            <div className="mt-6 flex gap-3">
              <button type="button" disabled={transferring} onClick={() => { setConfirmOpen(false); setTransactionPin(''); }} className="nova-btn-secondary flex-1">Cancel</button>
              <button type="submit" disabled={transferring || !/^\d{4,6}$/.test(transactionPin)} className="nova-btn-primary flex-1">{transferring ? 'Processing…' : 'Confirm & Send'}</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(benDeleteTarget)}
        title="Remove Beneficiary"
        message={`Remove ${benDeleteTarget?.beneficiary_name} (${benDeleteTarget?.account_number}) from your saved beneficiaries?`}
        confirmLabel="Remove"
        variant="danger"
        onConfirm={handleDeleteBeneficiary}
        onCancel={() => setBenDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}
