'use client';
import { useState, useCallback } from 'react';
import { useWallet } from '@/hooks/useWallet';
import ConnectWallet from '@/components/ConnectWallet';
import FundAccount from '@/components/FundAccount';
import AddTrustline from '@/components/AddTrustline';
import BalanceCard from '@/components/BalanceCard';
import LigoDashboard from '@/components/LigoDashboard';

export default function Home() {
  const wallet = useWallet();
  const { publicKey, connecting } = wallet;
  const [refreshKey, setRefreshKey] = useState(0);
  const [viewMode, setViewMode] = useState<'landing' | 'app'>('landing');

  const refreshBalances = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const enterApp = () => {
    setViewMode('app');
  };

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <main className="min-h-screen w-full bg-slate-50 text-slate-900 pb-16 font-sans">
      {/* Decorative top bar */}
      <div className="h-2 w-full bg-gradient-to-r from-sky-400 via-indigo-500 to-emerald-400" />

      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b border-slate-200/80 bg-slate-50/80 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setViewMode('landing')}>
            <svg className="h-8 w-8 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z" />
            </svg>
            <span className="text-2xl font-black tracking-tight bg-gradient-to-r from-sky-500 to-indigo-600 bg-clip-text text-transparent">
              LIGO
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <button onClick={() => { setViewMode('landing'); setTimeout(() => scrollToId('how-it-works'), 100); }} className="hover:text-slate-900 transition-colors">How It Works</button>
            <button onClick={() => { setViewMode('landing'); setTimeout(() => scrollToId('why-ligo'), 100); }} className="hover:text-slate-900 transition-colors">Why Ligo</button>
            <button onClick={() => { setViewMode('landing'); setTimeout(() => scrollToId('metrics'), 100); }} className="hover:text-slate-900 transition-colors">Metrics</button>
            <button onClick={() => { setViewMode('landing'); setTimeout(() => scrollToId('governance'), 100); }} className="hover:text-slate-900 transition-colors">Governance</button>
            <button onClick={() => { setViewMode('landing'); setTimeout(() => scrollToId('impact'), 100); }} className="hover:text-slate-900 transition-colors">Impact</button>
          </div>

          <div className="flex items-center gap-3">
            {publicKey && (
              <button
                onClick={() => setViewMode(viewMode === 'landing' ? 'app' : 'landing')}
                className="px-4 py-2 text-xs font-bold uppercase rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors shadow-sm"
              >
                {viewMode === 'landing' ? 'Go to App' : 'View Info'}
              </button>
            )}
            <ConnectWallet {...wallet} />
          </div>
        </div>
      </nav>

      {/* Render Landing Page View */}
      {viewMode === 'landing' && (
        <div className="space-y-24">
          {/* Hero Section */}
          <section className="relative overflow-hidden pt-16 pb-20">
            <div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-sky-200/40 blur-3xl -z-10" />
            <div className="absolute left-0 bottom-0 h-96 w-96 rounded-full bg-indigo-100/40 blur-3xl -z-10" />

            <div className="mx-auto max-w-4xl px-4 text-center">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 mb-6">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-500 el-pulse animate-pulse" />
                Stellar Network & Soroban Powered
              </span>
              <h1 className="text-4xl md:text-6xl font-black text-slate-950 tracking-tight leading-tight">
                Community-Owned Water, <br />
                <span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-indigo-600 bg-clip-text text-transparent px-1">
                  Powered by Transparency
                </span>
              </h1>
              <p className="mt-6 text-base md:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
                <span className="font-extrabold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">Ligo</span> enables rural communities to pool capital, govern infrastructure, and distribute water utility revenues transparently. Fund community pipelines using Water Share Tokens on the Stellar blockchain.
              </p>
              <div className="mt-10 flex flex-wrap justify-center gap-4">
                <button
                  onClick={publicKey ? enterApp : () => scrollToId('cta-section')}
                  className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-lg shadow-indigo-600/20 hover:shadow-xl transition-all transform hover:-translate-y-0.5"
                >
                  {publicKey ? 'Launch Cooperative App' : 'Join the Cooperative'}
                </button>
                <button
                  onClick={() => scrollToId('how-it-works')}
                  className="px-8 py-4 bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 rounded-2xl font-bold shadow-sm transition-all"
                >
                  Learn How It Works
                </button>
              </div>
            </div>
          </section>

          {/* How It Works Section */}
          <section id="how-it-works" className="mx-auto max-w-6xl px-4 scroll-mt-24">
            <div className="text-center max-w-xl mx-auto mb-16">
              <h2 className="text-3xl font-black text-slate-950 tracking-tight">Simple, Decentralized Operations</h2>
              <p className="mt-3 text-slate-600">
                <span className="font-extrabold text-indigo-600 bg-indigo-50 px-1 rounded">Ligo</span> replaces old complex systems with a three-step transparency loop.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  step: '01',
                  icon: (
                    <svg className="h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <circle cx="12" cy="12" r="9" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v8m-3-4h6" />
                    </svg>
                  ),
                  title: 'Get Water Share Tokens',
                  desc: 'Members purchase Water Share Tokens (WST). Each token represents partial ownership of the physical community water infrastructure.',
                },
                {
                  step: '02',
                  icon: (
                    <svg className="h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.475 3.475 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.475 3.475 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.475 3.475 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.475 3.475 0 013.138-3.138z" />
                    </svg>
                  ),
                  title: 'Participate in Governance',
                  desc: 'Vote on critical coop actions like pipe maintenance, pricing policies, and supervisor elections. Voting power is proportional to your tokens.',
                },
                {
                  step: '03',
                  icon: (
                    <svg className="h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  ),
                  title: 'Receive Automated Dividends',
                  desc: 'Collected water service fees are safely held in the Soroban contract. The platform automatically allocates dividends back to owners.',
                },
              ].map((item, index) => (
                <div key={index} className="rounded-3xl border border-white/50 bg-white p-8 shadow-sm hover:shadow-md transition-shadow relative">
                  <div className="absolute top-4 right-6 text-4xl font-black text-slate-100 font-mono select-none">{item.step}</div>
                  <div className="p-3 bg-sky-50 rounded-2xl w-fit mb-6">{item.icon}</div>
                  <h3 className="text-xl font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-3 text-sm text-slate-500 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Why Ligo Section */}
          <section id="why-ligo" className="mx-auto max-w-5xl px-4 scroll-mt-24">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">The Problem & The Solution</span>
                <h2 className="mt-2 text-3xl md:text-4xl font-black text-slate-950 tracking-tight leading-tight">
                  Reimagining Water Systems with <span className="font-extrabold text-indigo-600 bg-indigo-50 px-1 rounded">Ligo</span>
                </h2>
                <p className="mt-6 text-slate-600 leading-relaxed">
                  Rural water cooperatives frequently struggle with audit failures, elite capture of public funds, and deferred pipeline maintenance. <span className="font-semibold text-slate-950">Ligo</span> secures infrastructure transparency by putting governance and finance on-chain.
                </p>
                <div className="mt-8 space-y-4">
                  {[
                    'Transparent fund tracking on the public ledger',
                    'Direct community control over budgets and policies',
                    'Zero intermediary fee leakage with automated payouts',
                    'Increased investor confidence to scale rural piping projects',
                  ].map((benefit, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm text-slate-700 font-medium">
                      <span className="flex-shrink-0 h-5 w-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">✓</span>
                      {benefit}
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-3xl bg-indigo-950 p-8 text-indigo-200 relative overflow-hidden shadow-xl min-h-[300px] flex flex-col justify-between">
                <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-sky-500/20 blur-2xl" />
                <svg className="h-10 w-10 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <div className="mt-6">
                  <h4 className="text-lg font-bold text-white">Trust Minimization</h4>
                  <p className="mt-2 text-xs text-indigo-300 leading-relaxed">
                    By compiling code to Soroban WebAssembly, administrators cannot manipulate funds or vote weights. The smart contract acts as the ultimate neutral arbiter for the community.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Live Metrics Section */}
          <section id="metrics" className="mx-auto max-w-6xl px-4 scroll-mt-24">
            <div className="rounded-3xl bg-gradient-to-br from-indigo-900 to-slate-950 p-8 md:p-12 text-white shadow-xl text-center relative overflow-hidden">
              <div className="absolute right-0 bottom-0 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl" />
              
              <h3 className="text-xl md:text-2xl font-bold tracking-tight">
                <span className="text-indigo-400 bg-white/10 px-2.5 py-0.5 rounded font-black tracking-normal">LIGO</span> Ecosystem Transparency
              </h3>
              <p className="mt-2 text-sm text-indigo-300">Live operational data recorded directly on the Stellar testnet.</p>
              
              <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-8">
                {[
                  { value: '3,840 XLM', label: 'Total Capital Raised' },
                  { value: '182 Members', label: 'Token Shareholders' },
                  { value: '14 / 14', label: 'Proposals Passed' },
                  { value: '1.2M Liters', label: 'Water Distributed' },
                ].map((stat, i) => (
                  <div key={i} className="border-t border-white/10 pt-6">
                    <p className="text-3xl md:text-4xl font-black tracking-tight">{stat.value}</p>
                    <p className="mt-2 text-xs text-indigo-300 font-semibold uppercase tracking-wider">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Governance Preview */}
          <section id="governance" className="mx-auto max-w-5xl px-4 scroll-mt-24">
            <div className="text-center max-w-xl mx-auto mb-12">
              <h2 className="text-3xl font-black text-slate-950 tracking-tight">Active Community Governance</h2>
              <p className="mt-3 text-slate-600">
                Preview real decisions drafted and voted on by <span className="font-extrabold text-indigo-600 bg-indigo-50 px-1 rounded">Ligo</span> cooperative shareholders.
              </p>
            </div>

            <div className="space-y-6">
              {[
                {
                  id: 104,
                  title: 'Install Solar Submersible Pump in Sector 4',
                  description: 'Replace the aging diesel generator pump with a solar hybrid system to decrease monthly operational costs by 40%. Estimated budget: 1,500 XLM.',
                  yes: 85,
                  no: 15,
                  status: 'Active',
                },
                {
                  id: 103,
                  title: 'Main Pipeline Extension to Sitio Riverside',
                  description: 'Extend the secondary PVC pipeline by 800 meters to provide clean, piped water access to 45 new household cooperative members.',
                  yes: 98,
                  no: 2,
                  status: 'Passed & Executed',
                },
              ].map((prop) => (
                <div key={prop.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm relative">
                  <span className={`absolute top-6 right-6 px-3 py-1 rounded-full text-xs font-bold ${
                    prop.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-800'
                  }`}>
                    {prop.status}
                  </span>
                  <p className="text-xs text-gray-400 font-mono">Proposal #{prop.id}</p>
                  <h4 className="mt-1 text-lg font-bold text-slate-900">{prop.title}</h4>
                  <p className="mt-2 text-sm text-gray-500 leading-relaxed">{prop.description}</p>
                  
                  <div className="mt-6 flex items-center gap-6">
                    <div className="flex-1">
                      <div className="flex justify-between text-xs font-semibold text-gray-500 mb-2">
                        <span>Yes ({prop.yes}%)</span>
                        <span>No ({prop.no}%)</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 flex overflow-hidden">
                        <div className="bg-indigo-600" style={{ width: `${prop.yes}%` }} />
                        <div className="bg-rose-500" style={{ width: `${prop.no}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Revenue & Impact Section */}
          <section id="impact" className="mx-auto max-w-6xl px-4 scroll-mt-24">
            <div className="text-center max-w-xl mx-auto mb-16">
              <h2 className="text-3xl font-black text-slate-950 tracking-tight">Sustainable Financial Flow</h2>
              <p className="mt-3 text-slate-600">
                How capital flows transparently through the <span className="font-extrabold text-indigo-600 bg-indigo-50 px-1 rounded">Ligo</span> smart contracts.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  title: '1. Revenue Collection',
                  desc: 'Water service fees are collected monthly from cooperative households. Payments are logged on-chain.',
                  color: 'border-sky-200 bg-sky-50/20',
                  icon: (
                    <svg className="h-6 w-6 text-sky-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                    </svg>
                  ),
                },
                {
                  title: '2. Maintenance Pool',
                  desc: 'Admin records necessary maintenance expenses. The smart contract transfers funds directly to approved contractors.',
                  color: 'border-indigo-200 bg-indigo-50/20',
                  icon: (
                    <svg className="h-6 w-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  ),
                },
                {
                  title: '3. Dividend Distribution',
                  desc: 'The surplus fee revenue is updated on the dividend accumulator, allowing shareholders to claim payouts anytime.',
                  color: 'border-emerald-200 bg-emerald-50/20',
                  icon: (
                    <svg className="h-6 w-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l-7-7m-7-7v18" />
                    </svg>
                  ),
                },
              ].map((flow, i) => (
                <div key={i} className={`rounded-3xl border p-8 shadow-sm flex flex-col justify-between ${flow.color}`}>
                  <div className="p-3 bg-white/80 rounded-2xl w-fit mb-6 shadow-sm">{flow.icon}</div>
                  <div>
                    <h4 className="text-lg font-bold text-slate-900">{flow.title}</h4>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{flow.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Strong Call-to-Action */}
          <section id="cta-section" className="mx-auto max-w-4xl px-4 text-center">
            <div className="rounded-3xl bg-slate-900 p-8 md:p-12 text-white shadow-xl relative overflow-hidden">
              <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-indigo-500/20 blur-3xl" />
              <h2 className="text-3xl font-black tracking-tight text-white">
                Ready to Empower Your Community with <span className="text-indigo-400 bg-white/10 px-2 rounded">Ligo</span>?
              </h2>
              <p className="mt-4 text-slate-300 max-w-lg mx-auto text-sm">
                Connect Freighter wallet, request testnet tokens, and purchase your first Water Share Tokens to fund tomorrow’s infrastructure.
              </p>
              <div className="mt-8 flex justify-center">
                <ConnectWallet {...wallet} />
              </div>
              {publicKey && (
                <button
                  onClick={enterApp}
                  className="mt-4 text-sm font-semibold text-indigo-400 hover:text-indigo-300 underline"
                >
                  Enter Cooperative App Dashboard →
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Render Active Dashboard View */}
      {viewMode === 'app' && (
        <div className="mx-auto max-w-4xl px-4 py-8">
          {/* Back to Landing Page link */}
          <button
            onClick={() => setViewMode('landing')}
            className="mb-6 text-sm font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1.5"
          >
            ← Back to Landing Page Info
          </button>

          {publicKey && (
            <div className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Account Settings & Balances</h3>
              <div className="flex flex-wrap items-center gap-3 mb-6">
                <FundAccount publicKey={publicKey} onFunded={refreshBalances} />
                <AddTrustline publicKey={publicKey} onDone={refreshBalances} />
              </div>
              <BalanceCard publicKey={publicKey} refreshKey={refreshKey} />
            </div>
          )}

          <LigoDashboard publicKey={publicKey} onActionDone={refreshBalances} />
        </div>
      )}

      {/* Footer */}
      <footer className="mx-auto max-w-6xl px-4 mt-24 border-t border-slate-200 pt-8 text-xs text-slate-400">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
          <div className="flex items-center gap-2">
            <svg className="h-6 w-6 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z" />
            </svg>
            <span className="font-black text-slate-900 tracking-tight bg-gradient-to-r from-sky-500 to-indigo-600 bg-clip-text text-transparent">LIGO WATER COOP</span>
          </div>
          <div className="flex gap-4 font-semibold text-slate-500">
            <a href="#" className="hover:text-slate-900">Documentation</a>
            <a href="#" className="hover:text-slate-900">Community Github</a>
            <a href="#" className="hover:text-slate-900">Contact Coop</a>
          </div>
        </div>
        <p className="leading-relaxed">
          Disclaimer: <span className="font-bold">Ligo</span> is a decentralized simulation platform built on the Stellar Testnet network. Participation using Water Share Tokens represents simulated cooperative voting rights and dividend distributions. No real fiat financial liabilities are incurred.
        </p>
      </footer>
    </main>
  );
}
