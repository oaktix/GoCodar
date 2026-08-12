'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { Header } from '@/components/layout/Header';

const PLANS = [
  {
    id: 'free' as const,
    name: 'Free',
    price: '$0',
    period: '',
    description: 'Personal projects & exploration',
    features: ['1 Workspace', '1 Linked Repository', 'Community AI models', 'Basic memory'],
    color: 'border-white/10 bg-black/40',
    activeColor: 'border-[#2997ff] bg-[#2997ff]/10',
    btnClass: 'bg-white/10 hover:bg-white/20 text-white',
    btnLabel: 'Switch to Free',
  },
  {
    id: 'builder' as const,
    name: 'Builder',
    price: '$12',
    period: '/mo',
    description: 'Indie hackers & solo founders',
    badge: 'Most Popular',
    features: ['5 Workspaces', '10 Repositories', 'Auto build-fix agent', 'Persistent memory'],
    color: 'border-white/10 bg-black/40',
    activeColor: 'border-[#2997ff] bg-[#2997ff]/10',
    btnClass: 'bg-[#2997ff] hover:bg-[#0077ed] text-white',
    btnLabel: 'Upgrade to Builder',
  },
  {
    id: 'pro' as const,
    name: 'Pro',
    price: '$25',
    period: '/mo',
    description: 'Power users & startups',
    features: ['Unlimited Workspaces', 'Unlimited Repositories', 'Priority AI execution', 'Advanced memory & vault'],
    color: 'border-white/10 bg-black/40',
    activeColor: 'border-violet-500/40 bg-violet-500/10',
    btnClass: 'bg-violet-600 hover:bg-violet-700 text-white',
    btnLabel: 'Upgrade to Pro',
  },
];

export default function AccountPage() {
  const { user, isAuthenticated, updatePlan, logout, deleteAccount, loginWithGitHub } = useAuth();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [activeSection, setActiveSection] = useState<'profile' | 'subscription' | 'danger'>('profile');

  if (!user || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white font-sans">
        <Header />
        <main className="max-w-xl mx-auto px-6 pt-32 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
            <svg className="w-8 h-8 text-white/40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white">Sign In Required</h1>
            <p className="text-sm text-white/60 mt-2">Connect your GitHub account to manage your GoCodar workspace.</p>
          </div>
          <button
            onClick={loginWithGitHub}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full font-bold bg-white text-black hover:bg-white/90 text-sm shadow-xl transition"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            Connect GitHub to Continue
          </button>
        </main>
      </div>
    );
  }

  const handleDelete = async () => {
    setIsDeleting(true);
    await deleteAccount();
    setIsDeleting(false);
    setShowDeleteModal(false);
    window.location.href = '/';
  };

  const sections = [
    { id: 'profile' as const, label: 'Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
    { id: 'subscription' as const, label: 'Subscription', icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z' },
    { id: 'danger' as const, label: 'Danger Zone', icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' },
  ];

  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] font-sans selection:bg-white selection:text-black">
      <Header />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-24">
        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <img
              src={user.avatarUrl || '/icon-192.png'}
              alt={user.fullName || 'Avatar'}
              className="w-14 h-14 rounded-2xl border border-white/10 shadow-xl object-cover"
            />
            <div>
              <h1 className="text-2xl font-extrabold text-white leading-tight">{user.fullName || user.githubUsername}</h1>
              <p className="text-sm text-white/50 mt-0.5">@{user.githubUsername} · <span className="capitalize text-[#2997ff] font-semibold">{user.planId}</span> Plan</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/app"
              className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white font-semibold text-xs hover:bg-white/10 transition"
            >
              Open Workspace
            </Link>
            <button
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 font-semibold text-xs hover:bg-rose-500/20 transition"
            >
              Sign Out
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-6">
          {/* Sidebar Nav */}
          <aside className="md:w-52 shrink-0">
            <nav className="space-y-1 bg-[#121215] border border-white/10 rounded-2xl p-2">
              {sections.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setActiveSection(s.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition text-left ${
                    activeSection === s.id
                      ? 'bg-[#2997ff]/15 text-[#2997ff] border border-[#2997ff]/30'
                      : s.id === 'danger'
                      ? 'text-rose-400/70 hover:text-rose-400 hover:bg-rose-500/10'
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={s.icon} />
                  </svg>
                  {s.label}
                </button>
              ))}

              {/* Logout in sidebar */}
              <div className="pt-2 border-t border-white/10 mt-1">
                <button
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-400/70 hover:text-rose-400 hover:bg-rose-500/10 transition text-left"
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Sign Out
                </button>
              </div>
            </nav>
          </aside>

          {/* Content Panel */}
          <div className="flex-1 space-y-6">

            {/* ── PROFILE SECTION ── */}
            {activeSection === 'profile' && (
              <section className="space-y-4">
                <div className="p-6 rounded-3xl bg-[#121215] border border-white/10 space-y-5">
                  <h2 className="text-base font-bold text-white">Profile Information</h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                      <span className="text-white/40 uppercase tracking-wider text-[10px]">Full Name</span>
                      <p className="font-semibold text-white text-sm">{user.fullName || '—'}</p>
                    </div>

                    <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                      <span className="text-white/40 uppercase tracking-wider text-[10px]">Email</span>
                      <p className="font-semibold text-white text-sm truncate">{user.email}</p>
                    </div>

                    <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                      <span className="text-white/40 uppercase tracking-wider text-[10px]">GitHub Identity</span>
                      <p className="font-semibold text-emerald-400 text-sm flex items-center gap-1.5">
                        <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                          <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                        </svg>
                        @{user.githubUsername}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                      <span className="text-white/40 uppercase tracking-wider text-[10px]">Active Repository</span>
                      <p className="font-semibold text-white text-sm truncate">{user.selectedRepo || 'None selected'}</p>
                    </div>

                    <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                      <span className="text-white/40 uppercase tracking-wider text-[10px]">AI Provider</span>
                      <p className={`font-semibold text-sm ${user.aiKeyConnected ? 'text-emerald-400' : 'text-white/40'}`}>
                        {user.aiKeyConnected ? `${user.aiProvider || 'OpenRouter'} — Connected` : 'Not Configured'}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
                      <span className="text-white/40 uppercase tracking-wider text-[10px]">Custom Database</span>
                      <p className={`font-semibold text-sm ${user.supabaseConnected ? 'text-emerald-400' : 'text-white/40'}`}>
                        {user.supabaseConnected ? 'Supabase — Connected' : 'Using Default Platform DB'}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* ── SUBSCRIPTION SECTION ── */}
            {activeSection === 'subscription' && (
              <section id="subscription" className="space-y-4">
                <div className="p-6 rounded-3xl bg-[#121215] border border-white/10 space-y-5">
                  <div>
                    <h2 className="text-base font-bold text-white">Subscription & Billing</h2>
                    <p className="text-xs text-white/50 mt-1">All plans use your own AI provider keys. Zero markup on tokens.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {PLANS.map((plan) => {
                      const isCurrent = user.planId === plan.id;
                      return (
                        <div
                          key={plan.id}
                          className={`relative p-5 rounded-2xl border flex flex-col justify-between transition ${
                            isCurrent ? plan.activeColor : plan.color
                          }`}
                        >
                          {plan.badge && (
                            <span className="absolute -top-2.5 right-3 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#2997ff] text-white">
                              {plan.badge}
                            </span>
                          )}
                          <div className="space-y-3">
                            <div>
                              <h3 className="font-bold text-white">{plan.name}</h3>
                              <p className="text-xs text-white/50 mt-0.5">{plan.description}</p>
                            </div>
                            <p className="text-2xl font-black text-white">
                              {plan.price}
                              <span className="text-xs font-normal text-white/50">{plan.period}</span>
                            </p>
                            <ul className="space-y-1">
                              {plan.features.map((f) => (
                                <li key={f} className="flex items-center gap-1.5 text-[11px] text-white/70">
                                  <svg className="w-3 h-3 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                  </svg>
                                  {f}
                                </li>
                              ))}
                            </ul>
                          </div>

                          {isCurrent ? (
                            <span className="mt-4 text-xs font-semibold text-[#2997ff] flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#2997ff] animate-pulse" />
                              Current Plan
                            </span>
                          ) : (
                            <button
                              onClick={() => updatePlan(plan.id)}
                              className={`mt-4 w-full py-2 px-3 rounded-xl text-xs font-bold transition ${plan.btnClass}`}
                            >
                              {plan.btnLabel}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* ── DANGER ZONE ── */}
            {activeSection === 'danger' && (
              <section className="space-y-4">
                <div className="p-6 rounded-3xl bg-rose-500/5 border border-rose-500/20 space-y-4">
                  <h2 className="text-base font-bold text-rose-400 flex items-center gap-2">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    Danger Zone
                  </h2>

                  <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/10 space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-white">Sign Out of All Devices</p>
                      <p className="text-xs text-white/50 mt-1">Clears your local session. You can sign back in with GitHub at any time.</p>
                    </div>
                    <button
                      onClick={logout}
                      className="px-4 py-2 rounded-xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
                    >
                      Sign Out
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-500/5 border border-rose-500/10 space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-rose-300">Delete Account Permanently</p>
                      <p className="text-xs text-white/50 mt-1">
                        Permanently wipes your encrypted API keys, linked repositories, AI memory, and all workspace configurations. This action <strong className="text-rose-300">cannot be undone</strong>.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowDeleteModal(true)}
                      className="px-4 py-2 rounded-xl font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-xs transition"
                    >
                      Delete My Account
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-3xl bg-[#1c1c1e] border border-rose-500/30 text-white space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-rose-500/20 text-rose-400">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-base font-bold text-rose-400">Are you absolutely sure?</h3>
            </div>
            <p className="text-xs text-white/70 leading-relaxed">
              This permanently deletes all your AI API keys, repository links, memory records, and workspace preferences.
              You will be signed out immediately. <strong className="text-rose-300">This cannot be undone.</strong>
            </p>
            <div className="flex gap-3 pt-1">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-2.5 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 py-2.5 px-4 rounded-2xl font-bold bg-rose-500 hover:bg-rose-600 disabled:opacity-60 text-white text-xs transition shadow-lg"
              >
                {isDeleting ? 'Deleting...' : 'Yes, Delete Forever'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
