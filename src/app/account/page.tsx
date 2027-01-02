'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { Header } from '@/components/layout/Header';

const PRIMARY_BTN =
  'inline-flex items-center justify-center rounded-full bg-action text-on-action px-[22px] py-[11px] text-[17px] font-normal transition disabled:opacity-60';
const SECONDARY_BTN =
  'inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] text-[17px] font-normal transition';
const DANGER_GHOST_BTN =
  'inline-flex items-center justify-center rounded-full border border-danger text-danger bg-transparent px-[22px] py-[11px] text-[17px] font-normal transition';

const PLANS = [
  {
    id: 'free' as const,
    name: 'Free',
    price: '$0',
    period: '',
    description: 'Personal projects & exploration',
    features: ['1 Workspace', '1 Linked Repository', 'Community AI models', 'Basic memory'],
    btnClass: SECONDARY_BTN,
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
    btnClass: PRIMARY_BTN,
    btnLabel: 'Upgrade to Builder',
  },
  {
    id: 'pro' as const,
    name: 'Pro',
    price: '$25',
    period: '/mo',
    description: 'Power users & startups',
    features: ['Unlimited Workspaces', 'Unlimited Repositories', 'Priority AI execution', 'Advanced memory & vault'],
    btnClass: PRIMARY_BTN,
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
      <div className="min-h-screen bg-canvas text-ink font-sans">
        <Header />
        <main className="max-w-xl mx-auto px-6 pt-32 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-lg bg-parchment border border-hairline flex items-center justify-center">
            <svg className="w-8 h-8 text-ink-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-ink">Sign In Required</h1>
            <p className="text-sm text-ink-muted mt-2">Connect your GitHub account to manage your GoCodar workspace.</p>
          </div>
          <button
            onClick={loginWithGitHub}
            className={`${PRIMARY_BTN} gap-2.5`}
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

  const profileRows: { label: string; value: React.ReactNode; valueClass?: string }[] = [
    { label: 'Full Name', value: user.fullName || '—' },
    { label: 'Email', value: user.email, valueClass: 'truncate' },
    {
      label: 'GitHub Identity',
      value: (
        <>
          <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
          </svg>
          @{user.githubUsername}
        </>
      ),
      valueClass: 'inline-flex items-center gap-1.5',
    },
    { label: 'Active Repository', value: user.selectedRepo || 'None selected', valueClass: 'truncate' },
    {
      label: 'AI Provider',
      value: user.aiKeyConnected ? `${user.aiProvider || 'OpenRouter'} — Connected` : 'Not Configured',
      valueClass: user.aiKeyConnected ? 'text-success' : 'text-ink-muted',
    },
    {
      label: 'Custom Database',
      value: user.supabaseConnected ? 'Supabase — Connected' : 'Using Default Platform DB',
      valueClass: user.supabaseConnected ? 'text-success' : 'text-ink-muted',
    },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink font-sans selection:bg-action selection:text-on-action">
      <Header />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-24">
        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
          <div className="flex items-center gap-4">
            <img
              src={user.avatarUrl || '/icon-192.png'}
              alt={user.fullName || 'Avatar'}
              className="w-14 h-14 rounded-lg border border-hairline object-cover"
            />
            <div>
              <h1 className="text-2xl font-semibold text-ink leading-tight">{user.fullName || user.githubUsername}</h1>
              <p className="text-sm text-ink-muted mt-0.5">@{user.githubUsername} · <span className="capitalize text-action font-semibold">{user.planId}</span> Plan</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/app"
              className={SECONDARY_BTN}
            >
              Open Workspace
            </Link>
            <button
              onClick={logout}
              className={SECONDARY_BTN}
            >
              Sign Out
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-6">
          {/* Sidebar Nav */}
          <aside className="md:w-52 shrink-0">
            <nav className="space-y-1 bg-card border border-hairline rounded-lg p-2">
              {sections.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setActiveSection(s.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm font-semibold transition text-left ${
                    activeSection === s.id
                      ? 'bg-action/10 text-action'
                      : s.id === 'danger'
                      ? 'text-danger hover:bg-danger/10'
                      : 'text-ink-soft hover:text-ink hover:bg-parchment'
                  }`}
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={s.icon} />
                  </svg>
                  {s.label}
                </button>
              ))}

              {/* Logout in sidebar */}
              <div className="pt-2 border-t border-hairline mt-1">
                <button
                  onClick={logout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm font-semibold text-ink-soft hover:text-ink hover:bg-parchment transition text-left"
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
          <div className="flex-1 space-y-6 min-w-0">

            {/* ── PROFILE SECTION ── */}
            {activeSection === 'profile' && (
              <section className="space-y-4">
                <h2 className="text-2xl font-semibold text-ink">Profile Information</h2>
                <div className="bg-card border border-hairline rounded-lg divide-y divide-hairline">
                  {profileRows.map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-4">
                      <span className="text-[17px] text-ink">{row.label}</span>
                      <span className={`text-sm text-right min-w-0 ${row.valueClass ?? 'text-ink-muted'}`}>
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ── SUBSCRIPTION SECTION ── */}
            {activeSection === 'subscription' && (
              <section id="subscription" className="space-y-4">
                <div>
                  <h2 className="text-2xl font-semibold text-ink">Subscription &amp; Billing</h2>
                  <p className="text-sm text-ink-muted mt-1">All plans use your own AI provider keys. Zero markup on tokens.</p>
                </div>

                <div className="bg-card border border-hairline rounded-lg divide-y divide-hairline">
                  {PLANS.map((plan) => {
                    const isCurrent = user.planId === plan.id;
                    return (
                      <div
                        key={plan.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-5"
                      >
                        <div className="space-y-2 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[21px] font-semibold text-ink">{plan.name}</h3>
                            {plan.badge && (
                              <span className="px-2 py-0.5 rounded-full text-xs bg-action text-on-action">
                                {plan.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-ink-muted">{plan.description}</p>
                          <ul className="space-y-1">
                            {plan.features.map((f) => (
                              <li key={f} className="flex items-center gap-1.5 text-sm text-ink-soft">
                                <svg className="w-3 h-3 text-success shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                                {f}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                          <p className="text-2xl font-semibold text-ink">
                            {plan.price}
                            <span className="text-sm font-normal text-ink-muted">{plan.period}</span>
                          </p>

                          {isCurrent ? (
                            <span className="text-sm font-semibold text-action flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-action" />
                              Current Plan
                            </span>
                          ) : (
                            <button
                              onClick={() => updatePlan(plan.id)}
                              className={plan.btnClass}
                            >
                              {plan.btnLabel}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ── DANGER ZONE ── */}
            {activeSection === 'danger' && (
              <section className="space-y-4">
                <h2 className="text-2xl font-semibold text-danger flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  Danger Zone
                </h2>

                <div className="bg-card border border-hairline rounded-lg divide-y divide-hairline">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-5">
                    <div className="min-w-0">
                      <p className="text-[17px] font-semibold text-ink">Sign Out of All Devices</p>
                      <p className="text-sm text-ink-muted mt-1">Clears your local session. You can sign back in with GitHub at any time.</p>
                    </div>
                    <button
                      onClick={logout}
                      className={`${SECONDARY_BTN} shrink-0`}
                    >
                      Sign Out
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-5">
                    <div className="min-w-0">
                      <p className="text-[17px] font-semibold text-danger">Delete Account Permanently</p>
                      <p className="text-sm text-ink-muted mt-1">
                        Permanently wipes your encrypted API keys, linked repositories, AI memory, and all workspace configurations. This action <strong className="font-semibold text-danger">cannot be undone</strong>.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowDeleteModal(true)}
                      className={`${DANGER_GHOST_BTN} shrink-0`}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="w-full max-w-md p-6 rounded-lg bg-card border border-hairline text-ink space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-md bg-danger/10 text-danger">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-[21px] font-semibold text-ink">Are you absolutely sure?</h3>
            </div>
            <p className="text-sm text-ink-soft leading-relaxed">
              This permanently deletes all your AI API keys, repository links, memory records, and workspace preferences.
              You will be signed out immediately. <strong className="font-semibold text-danger">This cannot be undone.</strong>
            </p>
            <div className="flex gap-3 pt-1">
              <button
                onClick={() => setShowDeleteModal(false)}
                className={`${SECONDARY_BTN} flex-1`}
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="inline-flex items-center justify-center flex-1 rounded-full bg-danger text-on-action px-[22px] py-[11px] text-[17px] font-normal disabled:opacity-60 transition"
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
