'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { Header } from '@/components/layout/Header';

export default function AccountPage() {
  const { user, isAuthenticated, updatePlan, logout, deleteAccount } = useAuth();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!user || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-black text-white font-sans selection:bg-white selection:text-black">
        <Header />
        <main className="max-w-2xl mx-auto px-6 pt-24 text-center space-y-4">
          <h1 className="text-2xl font-bold text-white">Sign In Required</h1>
          <p className="text-sm text-white/60">Please sign in to manage your GoCodar account and subscriptions.</p>
          <Link
            href="/app"
            className="inline-block px-6 py-3 rounded-full font-bold bg-[#2997ff] text-white hover:bg-[#0077ed] transition text-xs shadow-lg"
          >
            Go to Workspace & Sign In
          </Link>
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

  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] font-sans pb-20 selection:bg-white selection:text-black">
      <Header />

      <main className="max-w-4xl mx-auto px-6 pt-12 space-y-8">
        {/* Page Title */}
        <div className="flex flex-wrap items-center justify-between border-b border-white/10 pb-4 gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2997ff]">User Dashboard</span>
            <h1 className="text-3xl font-extrabold text-white tracking-tight mt-0.5">Account Settings</h1>
          </div>
          <button
            onClick={logout}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-semibold text-xs transition"
          >
            Sign Out & Logout
          </button>
        </div>

        {/* Profile Card */}
        <div className="p-6 rounded-3xl bg-[#121215] border border-white/10 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <svg className="w-5 h-5 text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Profile Information
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
              <span className="text-white/50">Full Name</span>
              <p className="font-semibold text-white text-sm">{user.fullName || 'Developer'}</p>
            </div>

            <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
              <span className="text-white/50">Email Address</span>
              <p className="font-semibold text-white text-sm">{user.email}</p>
            </div>

            <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
              <span className="text-white/50">Connected GitHub</span>
              <p className="font-semibold text-emerald-400 text-sm">
                {user.githubConnected ? `@${user.githubUsername || 'connected-user'}` : 'Not Connected'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-black/40 border border-white/5 space-y-1">
              <span className="text-white/50">AI Provider Key</span>
              <p className="font-semibold text-emerald-400 text-sm">
                {user.aiKeyConnected ? `${user.aiProvider || 'OpenRouter'} Connected` : 'Not Attached'}
              </p>
            </div>
          </div>
        </div>

        {/* Subscription Plan Switcher */}
        <div className="p-6 rounded-3xl bg-[#121215] border border-white/10 space-y-5">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <svg className="w-5 h-5 text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Subscription Plan & Billing
            </h2>
            <p className="text-xs text-white/60 mt-1">Upgrade or downgrade your workspace tier anytime.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Free */}
            <div className={`p-4 rounded-2xl border flex flex-col justify-between ${user.planId === 'free' ? 'border-[#2997ff] bg-[#2997ff]/10' : 'border-white/10 bg-black/40'}`}>
              <div>
                <h3 className="font-bold text-white">Free</h3>
                <p className="text-xs text-white/60 mb-2">$0/month</p>
                <span className="text-[10px] text-white/70">1 workspace, 1 repo</span>
              </div>
              {user.planId === 'free' ? (
                <span className="mt-3 text-xs font-semibold text-[#2997ff]">Current Active Plan</span>
              ) : (
                <button onClick={() => updatePlan('free')} className="mt-3 py-1.5 px-3 rounded-xl bg-white/10 text-xs font-semibold text-white hover:bg-white/20 transition">Switch to Free</button>
              )}
            </div>

            {/* Builder */}
            <div className={`p-4 rounded-2xl border flex flex-col justify-between ${user.planId === 'builder' ? 'border-[#2997ff] bg-[#2997ff]/10' : 'border-white/10 bg-black/40'}`}>
              <div>
                <h3 className="font-bold text-white">Builder</h3>
                <p className="text-xs text-white/60 mb-2">$12/month</p>
                <span className="text-[10px] text-white/70">5 workspaces, 10 repos, auto build-fix</span>
              </div>
              {user.planId === 'builder' ? (
                <span className="mt-3 text-xs font-semibold text-[#2997ff]">Current Active Plan</span>
              ) : (
                <button onClick={() => updatePlan('builder')} className="mt-3 py-1.5 px-3 rounded-xl bg-[#2997ff] text-xs font-semibold text-white hover:bg-[#0077ed] transition">Upgrade to Builder</button>
              )}
            </div>

            {/* Pro */}
            <div className={`p-4 rounded-2xl border flex flex-col justify-between ${user.planId === 'pro' ? 'border-[#2997ff] bg-[#2997ff]/10' : 'border-white/10 bg-black/40'}`}>
              <div>
                <h3 className="font-bold text-white">Pro</h3>
                <p className="text-xs text-white/60 mb-2">$25/month</p>
                <span className="text-[10px] text-white/70">Unlimited workspaces & sandboxes</span>
              </div>
              {user.planId === 'pro' ? (
                <span className="mt-3 text-xs font-semibold text-[#2997ff]">Current Active Plan</span>
              ) : (
                <button onClick={() => updatePlan('pro')} className="mt-3 py-1.5 px-3 rounded-xl bg-white/10 text-xs font-semibold text-white hover:bg-white/20 transition">Upgrade to Pro</button>
              )}
            </div>
          </div>
        </div>

        {/* Danger Zone: Delete Account */}
        <div className="p-6 rounded-3xl bg-rose-500/5 border border-rose-500/20 space-y-3">
          <h2 className="text-base font-bold text-rose-400">Danger Zone</h2>
          <p className="text-xs text-white/60">
            Deleting your account will permanently wipe all encrypted API keys, saved memory, and configuration settings.
          </p>
          <button
            onClick={() => setShowDeleteModal(true)}
            className="px-4 py-2 rounded-xl font-bold bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-xs transition"
          >
            Delete Account Permanently
          </button>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md p-6 rounded-3xl bg-[#1c1c1e] border border-rose-500/30 text-white space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-rose-400">Are you absolutely sure?</h3>
            <p className="text-xs text-white/70 leading-relaxed">
              This action cannot be undone. All your saved AI API keys, repository links, and custom workspace preferences will be deleted immediately.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-2.5 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 py-2.5 px-4 rounded-2xl font-bold bg-rose-500 hover:bg-rose-600 text-white text-xs transition shadow-lg"
              >
                {isDeleting ? 'Deleting...' : 'Yes, Delete Account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
