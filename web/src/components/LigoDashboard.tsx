'use client';
import { useState, useEffect, useCallback } from 'react';
import {
  contractConfigured,
  readCoopStats,
  readUserShares,
  readClaimableDividends,
  readAllProposals,
  readAdminAddress,
  readIsOperator,
  readOperators,
  buildBuySharesXDR,
  buildRecordRevenueXDR,
  buildClaimDividendsXDR,
  buildCreateProposalXDR,
  buildVoteXDR,
  buildAddOperatorXDR,
  buildRemoveOperatorXDR,
  buildRecordExpenseXDR,
  type CoopStats,
  type Proposal,
} from '@/lib/contract';
import { submitSignedXDR, pollTransaction } from '@/lib/payment';
import { NETWORK_PASSPHRASE } from '@/lib/stellar';

type UserRole = 'admin' | 'operator' | 'member';

function RoleBadge({ role }: { role: UserRole }) {
  const styles: Record<UserRole, string> = {
    admin:    'bg-amber-100 text-amber-800 border border-amber-300',
    operator: 'bg-sky-100  text-sky-800  border border-sky-300',
    member:   'bg-indigo-50 text-indigo-700 border border-indigo-200',
  };
  const icons: Record<UserRole, string> = {
    admin:    '🛡️',
    operator: '🔧',
    member:   '🪙',
  };
  const labels: Record<UserRole, string> = {
    admin:    'Admin',
    operator: 'Operator',
    member:   'Member',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${styles[role]}`}>
      {icons[role]} {labels[role]}
    </span>
  );
}

export default function LigoDashboard({
  publicKey,
  onActionDone,
}: {
  publicKey: string | null;
  onActionDone: () => void;
}) {
  const configured = contractConfigured();

  // Global state
  const [stats, setStats]                     = useState<CoopStats | null>(null);
  const [userShares, setUserShares]           = useState<number>(0);
  const [claimable, setClaimable]             = useState<number>(0);
  const [proposals, setProposals]             = useState<Proposal[]>([]);
  const [operators, setOperators]             = useState<string[]>([]);
  const [role, setRole]                       = useState<UserRole>('member');
  // DEV ONLY: client-side role override for testing UI without being real admin
  const [devRole, setDevRole]                 = useState<UserRole | null>(null);
  const effectiveRole: UserRole               = devRole ?? role;

  const [loading, setLoading] = useState(configured);
  const [busy, setBusy]       = useState(false);
  const [error, setError]     = useState('');
  const [successMsg, setSuccess] = useState('');

  // Form state
  const [buyAmount,       setBuyAmount]       = useState('');
  const [revAmount,       setRevAmount]       = useState('');
  const [expAmount,       setExpAmount]       = useState('');
  const [expRecipient,    setExpRecipient]    = useState('');
  const [propTitle,       setPropTitle]       = useState('');
  const [propDesc,        setPropDesc]        = useState('');
  const [propDuration,    setPropDuration]    = useState('86400');
  const [newOperator,     setNewOperator]     = useState('');
  const [activeTab,       setActiveTab]       = useState<'member' | 'operator' | 'admin'>('member');
  const [showDevPanel,    setShowDevPanel]    = useState(false);

  // -------------------------------------------------------------------------
  // Data refresh
  // -------------------------------------------------------------------------
  const refreshData = useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    setError('');
    try {
      const globalStats = await readCoopStats();
      setStats(globalStats);

      const ops = await readOperators();
      setOperators(ops);

      if (publicKey) {
        const shares    = await readUserShares(publicKey);
        const divs      = await readClaimableDividends(publicKey);
        const adminAddr = await readAdminAddress();
        const isOp      = await readIsOperator(publicKey);

        setUserShares(shares);
        setClaimable(divs);

        if (adminAddr && publicKey === adminAddr) {
          setRole('admin');
        } else if (isOp) {
          setRole('operator');
        } else {
          setRole('member');
        }
      } else {
        setUserShares(0);
        setClaimable(0);
        setRole('member');
      }

      if (globalStats.proposalsCount > 0) {
        const list = await readAllProposals(globalStats.proposalsCount);
        setProposals(list.reverse());
      } else {
        setProposals([]);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to fetch contract data.');
    } finally {
      setLoading(false);
    }
  }, [configured, publicKey]);

  useEffect(() => { refreshData(); }, [refreshData]);

  // -------------------------------------------------------------------------
  // Generic transaction helper
  // -------------------------------------------------------------------------
  const handleTx = async (buildXDR: () => Promise<string>, successMessage: string) => {
    if (!publicKey) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const xdr      = await buildXDR();
      const freighter = await import('@stellar/freighter-api');
      const signed   = await freighter.signTransaction(xdr, {
        networkPassphrase: NETWORK_PASSPHRASE,
        address: publicKey,
      });
      if (signed.error) {
        throw new Error(typeof signed.error === 'string' ? signed.error : 'Signing rejected.');
      }
      const hash = await submitSignedXDR(signed.signedTxXdr);
      await pollTransaction(hash);
      setSuccess(successMessage);
      await refreshData();
      onActionDone();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Transaction failed.');
    } finally {
      setBusy(false);
    }
  };

  // -------------------------------------------------------------------------
  // Action handlers
  // -------------------------------------------------------------------------
  const buyShares      = () => { const a = Number(buyAmount); if (a > 0) { handleTx(() => buildBuySharesXDR(publicKey!, a), `Bought ${a} WST!`); setBuyAmount(''); } };
  const recordRevenue  = () => { const a = Number(revAmount); if (a > 0) { handleTx(() => buildRecordRevenueXDR(publicKey!, a), `Recorded ${a} XLM revenue!`); setRevAmount(''); } };
  const recordExpense  = () => { const a = Number(expAmount); if (a > 0 && expRecipient) { handleTx(() => buildRecordExpenseXDR(publicKey!, expRecipient, a), `Expense of ${a} XLM recorded!`); setExpAmount(''); setExpRecipient(''); } };
  const claimDividends = () => { if (claimable > 0) handleTx(() => buildClaimDividendsXDR(publicKey!), `Claimed ${claimable} XLM!`); };
  const createProposal = () => { if (propTitle && propDesc) { handleTx(() => buildCreateProposalXDR(publicKey!, propTitle, propDesc, Number(propDuration)), 'Proposal created!'); setPropTitle(''); setPropDesc(''); } };
  const castVote       = (id: number, approve: boolean) => handleTx(() => buildVoteXDR(publicKey!, id, approve), `Vote cast on Proposal #${id}!`);
  const addOperator    = () => { if (newOperator) { handleTx(() => buildAddOperatorXDR(publicKey!, newOperator), `Operator ${newOperator.slice(0, 8)}… added!`); setNewOperator(''); } };
  const removeOperator = (addr: string) => handleTx(() => buildRemoveOperatorXDR(publicKey!, addr), `Operator removed.`);

  // -------------------------------------------------------------------------
  // Not configured guard
  // -------------------------------------------------------------------------
  if (!configured) {
    return (
      <div className="rounded-2xl border border-dashed border-sky-300 bg-sky-50/20 p-8 text-center backdrop-blur-md">
        <h2 className="text-xl font-bold text-sky-950">
          <span className="font-black text-indigo-600 bg-white px-2 py-0.5 rounded shadow-sm">Ligo</span> Contract Missing
        </h2>
        <p className="mt-3 text-sm text-sky-800">
          Ugg! Deploy <span className="font-extrabold text-sky-950 bg-sky-100/40 px-1 rounded">Ligo</span> smart contract first. Run:
        </p>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-slate-950 p-4 text-left text-xs text-sky-400 font-mono shadow-inner">
          ./scripts/deploy_ligo.sh
        </pre>
        <p className="mt-3 text-xs text-sky-700">
          This writes the contract ID to <code>web/.env.local</code>. Restart server afterwards!
        </p>
      </div>
    );
  }

  const ownershipPct = stats && stats.totalShares > 0
    ? ((userShares / stats.totalShares) * 100).toFixed(2)
    : '0.00';

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <div className="space-y-8">

      {/* ── 🧪 DEV TESTING PANEL ── */}
      {publicKey && (
        <div className="rounded-2xl border-2 border-dashed border-yellow-400 bg-yellow-50/80 backdrop-blur-sm overflow-hidden">
          <button
            onClick={() => setShowDevPanel(p => !p)}
            className="w-full flex items-center justify-between px-5 py-3 text-left group"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-yellow-900">
              <svg className="h-4 w-4 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.78 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
              🧪 Testing Mode
              {devRole && (
                <span className="ml-2 rounded-full bg-yellow-200 border border-yellow-400 px-2 py-0.5 text-xs font-bold text-yellow-900">
                  Override: {devRole.toUpperCase()}
                </span>
              )}
            </span>
            <svg
              className={`h-4 w-4 text-yellow-600 transition-transform ${showDevPanel ? 'rotate-180' : ''}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showDevPanel && (
            <div className="border-t border-yellow-300 bg-yellow-50 px-5 py-4 space-y-4">
              <p className="text-xs text-yellow-700 font-medium">
                Force-switch UI role without needing to be the real on-chain admin. <strong>Client-side only — never touches the contract.</strong>
              </p>
              <div className="flex flex-wrap gap-2">
                {(['admin', 'operator', 'member'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => {
                      setDevRole(devRole === r ? null : r);
                      // Auto-switch to the relevant tab
                      if (r === 'admin')    setActiveTab('admin');
                      if (r === 'operator') setActiveTab('operator');
                      if (r === 'member')   setActiveTab('member');
                    }}
                    className={`px-4 py-2 rounded-xl text-sm font-bold border-2 transition-all ${
                      devRole === r
                        ? r === 'admin'    ? 'bg-amber-500 border-amber-600 text-white shadow-md'
                          : r === 'operator' ? 'bg-sky-500 border-sky-600 text-white shadow-md'
                          : 'bg-indigo-500 border-indigo-600 text-white shadow-md'
                        : 'bg-white border-yellow-300 text-yellow-800 hover:border-yellow-500'
                    }`}
                  >
                    {r === 'admin' ? '🛡️ Admin' : r === 'operator' ? '🔧 Operator' : '🪙 Member'}
                  </button>
                ))}
                {devRole && (
                  <button
                    onClick={() => { setDevRole(null); setActiveTab('member'); }}
                    className="px-4 py-2 rounded-xl text-sm font-bold border-2 border-red-300 bg-white text-red-600 hover:border-red-500 transition-all"
                  >
                    ✕ Reset to Real Role ({role})
                  </button>
                )}
              </div>
              <p className="text-xs text-yellow-600 italic">
                Real on-chain role: <strong>{role}</strong>{devRole && devRole !== role ? ` → overriding to ${devRole}` : ''}
              </p>
            </div>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Shares Issued',   value: stats?.totalShares ?? 0,     unit: 'WST' },
          { label: 'Total Fees Collected',  value: stats?.totalRevenue ?? 0,    unit: 'XLM' },
          { label: 'Maintenance Expenses',  value: stats?.totalExpenses ?? 0,   unit: 'XLM' },
          { label: 'Active Proposals',      value: stats?.proposalsCount ?? 0,  unit: '' },
        ].map((item, i) => (
          <div key={i} className="rounded-2xl border border-white/40 bg-white/70 p-4 shadow-sm backdrop-blur-md transition-transform hover:scale-[1.02]">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{item.label}</p>
            <p className="mt-2 text-2xl font-black text-slate-950">
              {item.value} <span className="text-xs font-normal text-gray-400">{item.unit}</span>
            </p>
          </div>
        ))}
      </div>

      {/* ── Member Identity Card ── */}
      {publicKey && (
        <div className="rounded-3xl bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950 p-6 text-white shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-cyan-500/10 blur-3xl" />
          <div className="absolute left-10 bottom-0 h-24 w-24 rounded-full bg-indigo-500/20 blur-2xl" />

          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <p className="text-xs text-indigo-300 font-mono tracking-widest uppercase">Your Account</p>
                <RoleBadge role={effectiveRole} />
              </div>
              <h3 className="font-bold text-lg text-indigo-100">
                {effectiveRole === 'admin' ? 'Cooperative Administrator' : effectiveRole === 'operator' ? 'Cooperative Operator' : 'Water Share Owner'}
              </h3>
              <div className="mt-4 flex gap-8">
                <div>
                  <p className="text-xs text-indigo-400 uppercase font-semibold">Your Shares</p>
                  <p className="text-2xl font-black">{userShares} <span className="text-sm font-normal text-indigo-300">WST</span></p>
                </div>
                <div>
                  <p className="text-xs text-indigo-400 uppercase font-semibold">Ownership</p>
                  <p className="text-2xl font-black">{ownershipPct}%</p>
                </div>
              </div>
            </div>

            <div className="w-full md:w-auto bg-white/5 border border-white/10 rounded-2xl p-4 backdrop-blur-sm flex justify-between md:flex-col items-center md:items-start gap-4">
              <div>
                <p className="text-xs text-indigo-300 font-semibold uppercase">Claimable Dividends</p>
                <p className="text-2xl font-black text-cyan-400">{claimable} XLM</p>
              </div>
              <button
                onClick={claimDividends}
                disabled={busy || claimable <= 0}
                className="w-full md:w-auto px-5 py-2.5 rounded-xl font-bold bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 transition-colors shadow-md disabled:shadow-none"
              >
                Claim Payout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Role-Based Panels ── */}
      {publicKey ? (
        <div className="space-y-6">

          {/* Role Tab Switcher (only show tabs relevant to role) */}
          <div className="flex gap-2 border-b border-gray-200 pb-1">
            <button
              onClick={() => setActiveTab('member')}
              className={`px-4 py-2 rounded-t-xl text-sm font-bold transition-colors ${activeTab === 'member' ? 'bg-indigo-600 text-white' : 'text-gray-500 hover:text-indigo-700'}`}
            >
              🪙 Member
            </button>
            {(effectiveRole === 'operator' || effectiveRole === 'admin') && (
              <button
                onClick={() => setActiveTab('operator')}
                className={`px-4 py-2 rounded-t-xl text-sm font-bold transition-colors ${activeTab === 'operator' ? 'bg-sky-600 text-white' : 'text-gray-500 hover:text-sky-700'}`}
              >
                🔧 Operator
              </button>
            )}
            {effectiveRole === 'admin' && (
              <button
                onClick={() => setActiveTab('admin')}
                className={`px-4 py-2 rounded-t-xl text-sm font-bold transition-colors ${activeTab === 'admin' ? 'bg-amber-600 text-white' : 'text-gray-500 hover:text-amber-700'}`}
              >
                🛡️ Admin
              </button>
            )}
          </div>

          {/* ── MEMBER Tab ── */}
          {activeTab === 'member' && (
            <div className="grid md:grid-cols-2 gap-6">
              {/* Buy Shares */}
              <div className="rounded-2xl border border-white/50 bg-white/80 p-6 shadow-sm backdrop-blur-md">
                <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <svg className="h-5 w-5 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z" />
                  </svg>
                  Purchase Water Share Tokens
                </h4>
                <p className="mt-2 text-xs text-gray-500">
                  Buy WST to participate in governance and earn dividend payouts. 1 XLM = 1 WST.
                </p>
                <div className="mt-4 flex gap-2">
                  <input
                    type="number"
                    placeholder="Amount (XLM)"
                    value={buyAmount}
                    onChange={(e) => setBuyAmount(e.target.value)}
                    className="flex-1 rounded-xl border border-gray-300 px-4 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    onClick={buyShares}
                    disabled={busy || !buyAmount}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold shadow-md transition-colors disabled:opacity-50"
                  >
                    Buy WST
                  </button>
                </div>
              </div>

              {/* Member read-only info */}
              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-6 shadow-sm flex flex-col justify-center">
                <h4 className="text-base font-bold text-indigo-900 flex items-center gap-2">
                  <svg className="h-5 w-5 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Your Member Rights
                </h4>
                <ul className="mt-4 space-y-2 text-sm text-indigo-800">
                  <li className="flex items-center gap-2"><span className="text-emerald-600 font-bold">✓</span> Vote on cooperative proposals</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-600 font-bold">✓</span> Claim dividend payouts</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-600 font-bold">✓</span> Buy more Water Share Tokens</li>
                  <li className="flex items-center gap-2"><span className="text-rose-500 font-bold">✗</span> Record revenue (Operator/Admin only)</li>
                  <li className="flex items-center gap-2"><span className="text-rose-500 font-bold">✗</span> Create proposals (Admin only)</li>
                </ul>
              </div>
            </div>
          )}

          {/* ── OPERATOR Tab ── */}
          {activeTab === 'operator' && (effectiveRole === 'operator' || effectiveRole === 'admin') && (
            <div className="grid md:grid-cols-2 gap-6">
              {/* Record Revenue */}
              <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-6 shadow-sm backdrop-blur-md">
                <h4 className="text-base font-bold text-sky-900 flex items-center gap-2">
                  <svg className="h-5 w-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Record Service Fee Revenue
                </h4>
                <p className="mt-2 text-xs text-sky-700">
                  Submit water usage fee collections to the cooperative treasury. Increases dividend pool for all shareholders.
                </p>
                <div className="mt-4 flex gap-2">
                  <input
                    type="number"
                    placeholder="Amount (XLM)"
                    value={revAmount}
                    onChange={(e) => setRevAmount(e.target.value)}
                    className="flex-1 rounded-xl border border-sky-300 px-4 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                  <button
                    onClick={recordRevenue}
                    disabled={busy || !revAmount}
                    className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-sm font-bold shadow-md transition-colors disabled:opacity-50"
                  >
                    Submit
                  </button>
                </div>
              </div>

              {/* Operator permissions info */}
              <div className="rounded-2xl border border-sky-100 bg-white/70 p-6 shadow-sm flex flex-col justify-center">
                <h4 className="text-base font-bold text-sky-900 flex items-center gap-2">
                  <svg className="h-5 w-5 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  Operator Permissions
                </h4>
                <ul className="mt-4 space-y-2 text-sm text-sky-900">
                  <li className="flex items-center gap-2"><span className="text-emerald-600 font-bold">✓</span> Record service fee revenue</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-600 font-bold">✓</span> All Member rights (vote, buy, claim)</li>
                  <li className="flex items-center gap-2"><span className="text-rose-500 font-bold">✗</span> Create governance proposals</li>
                  <li className="flex items-center gap-2"><span className="text-rose-500 font-bold">✗</span> Manage other operators</li>
                  <li className="flex items-center gap-2"><span className="text-rose-500 font-bold">✗</span> Record expenses</li>
                </ul>
              </div>
            </div>
          )}

          {/* ── ADMIN Tab ── */}
          {activeTab === 'admin' && effectiveRole === 'admin' && (
            <div className="space-y-6">

              {/* Admin: Operator Management */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6 shadow-sm">
                <h4 className="text-base font-bold text-amber-900 flex items-center gap-2">
                  <svg className="h-5 w-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  Operator Management
                </h4>
                <p className="mt-1 text-xs text-amber-700">
                  Authorized operators can record water service fee revenue. Admin can add or remove them.
                </p>

                {/* Add operator */}
                <div className="mt-4 flex gap-2">
                  <input
                    type="text"
                    placeholder="Stellar address (G...)"
                    value={newOperator}
                    onChange={(e) => setNewOperator(e.target.value)}
                    className="flex-1 rounded-xl border border-amber-300 px-4 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                  />
                  <button
                    onClick={addOperator}
                    disabled={busy || !newOperator}
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-bold shadow-md transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    + Add Operator
                  </button>
                </div>

                {/* Current operators list */}
                <div className="mt-5">
                  <p className="text-xs font-semibold text-amber-800 uppercase tracking-wider mb-2">
                    Current Operators ({operators.length})
                  </p>
                  {operators.length === 0 ? (
                    <p className="text-sm text-amber-600 italic">No operators assigned yet. Ugg!</p>
                  ) : (
                    <ul className="space-y-2">
                      {operators.map((addr) => (
                        <li key={addr} className="flex items-center justify-between gap-4 rounded-xl bg-white/60 border border-amber-100 px-4 py-2 shadow-sm">
                          <span className="font-mono text-xs text-slate-700 truncate">{addr}</span>
                          <button
                            onClick={() => removeOperator(addr)}
                            disabled={busy}
                            className="text-xs text-rose-600 hover:text-rose-800 font-bold shrink-0 transition-colors disabled:opacity-40"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Admin: Create Proposal */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 shadow-inner">
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <svg className="h-5 w-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Draft New Governance Proposal
                </h4>
                <div className="mt-4 space-y-4">
                  <input
                    type="text"
                    placeholder="Proposal Title (e.g., Upgrade Main Pump)"
                    value={propTitle}
                    onChange={(e) => setPropTitle(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 px-4 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <textarea
                    placeholder="Detail objectives, costs, and timeline..."
                    value={propDesc}
                    onChange={(e) => setPropDesc(e.target.value)}
                    rows={3}
                    className="w-full rounded-xl border border-gray-300 px-4 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex gap-4 items-center">
                    <label className="text-xs text-gray-500 font-semibold uppercase">Voting Period:</label>
                    <select
                      value={propDuration}
                      onChange={(e) => setPropDuration(e.target.value)}
                      className="rounded-xl border border-gray-300 px-3 py-1.5 text-sm bg-white"
                    >
                      <option value="3600">1 Hour (testing)</option>
                      <option value="86400">1 Day</option>
                      <option value="604800">7 Days</option>
                    </select>
                    <div className="flex-1 text-right">
                      <button
                        onClick={createProposal}
                        disabled={busy || !propTitle || !propDesc}
                        className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold shadow-md transition-colors disabled:opacity-50"
                      >
                        Submit Proposal
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Admin: Record Expense */}
              <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-6 shadow-sm">
                <h4 className="text-base font-bold text-rose-900 flex items-center gap-2">
                  <svg className="h-5 w-5 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  Record Infrastructure Expense
                </h4>
                <p className="mt-1 text-xs text-rose-700">Transfers tokens from treasury to recipient (e.g. contractor). Admin-only.</p>
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Recipient address (G...)"
                    value={expRecipient}
                    onChange={(e) => setExpRecipient(e.target.value)}
                    className="md:col-span-2 rounded-xl border border-rose-300 px-4 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400 font-mono"
                  />
                  <input
                    type="number"
                    placeholder="Amount (XLM)"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="rounded-xl border border-rose-300 px-4 py-2 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400"
                  />
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    onClick={recordExpense}
                    disabled={busy || !expAmount || !expRecipient}
                    className="px-6 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-bold shadow-md transition-colors disabled:opacity-50"
                  >
                    Record Expense
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-center">
          <p className="text-sm text-amber-800">
            Ugg! Connect wallet above to interact with the platform (buy shares, vote, claim dividends).
          </p>
        </div>
      )}

      {/* ── Governance & Proposals Section ── */}
      <div className="space-y-6">
        <div className="flex justify-between items-center border-b border-gray-200 pb-3">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <svg className="h-5 w-5 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.475 3.475 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.475 3.475 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.475 3.475 0 013.138-3.138z" />
            </svg>
            On-Chain Governance Decisions
          </h3>
          {publicKey && (
            <span className="text-xs text-gray-400 font-medium">Voting power = your WST balance</span>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-gray-400">Reading proposals from Stellar ledger…</p>
        ) : proposals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white py-12 text-center text-gray-400">
            <p>No active proposals. Ugg!</p>
            {effectiveRole === 'admin' && <p className="mt-2 text-xs">Go to Admin tab to create one.</p>}
          </div>
        ) : (
          <div className="space-y-4">
            {proposals.map((prop) => {
              const active     = Date.now() / 1000 < prop.deadline;
              const totalVotes = prop.yesVotes + prop.noVotes;
              const yesPct     = totalVotes > 0 ? (prop.yesVotes / totalVotes) * 100 : 0;
              const noPct      = totalVotes > 0 ? (prop.noVotes  / totalVotes) * 100 : 0;

              return (
                <div key={prop.id} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm relative overflow-hidden">
                  <div className={`absolute top-0 right-0 px-3 py-1 text-xs font-semibold rounded-bl-xl ${
                    active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {active ? 'Active' : 'Closed'}
                  </div>

                  <p className="text-xs text-gray-400 font-mono">Proposal #{prop.id}</p>
                  <h4 className="mt-1 text-lg font-bold text-slate-900">{prop.title}</h4>
                  <p className="mt-2 text-sm text-gray-600 leading-relaxed">{prop.description}</p>

                  <div className="mt-4 space-y-2">
                    <div className="flex justify-between text-xs text-gray-500 font-semibold">
                      <span>Yes: {prop.yesVotes} WST ({yesPct.toFixed(1)}%)</span>
                      <span>No: {prop.noVotes} WST ({noPct.toFixed(1)}%)</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 flex">
                      <div className="h-full bg-emerald-500 transition-all" style={{ width: `${yesPct}%` }} />
                      <div className="h-full bg-rose-500 transition-all" style={{ width: `${noPct}%` }} />
                    </div>
                  </div>

                  {active && publicKey && (
                    <div className="mt-6 flex justify-end gap-3">
                      <button
                        onClick={() => castVote(prop.id, true)}
                        disabled={busy}
                        className="px-4 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        Vote Yes
                      </button>
                      <button
                        onClick={() => castVote(prop.id, false)}
                        disabled={busy}
                        className="px-4 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold transition-colors disabled:opacity-50"
                      >
                        Vote No
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Alerts ── */}
      {successMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-800 text-sm font-semibold animate-pulse">
          ✓ {successMsg}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-rose-800 text-sm font-semibold">
          ✗ {error}
        </div>
      )}
    </div>
  );
}
