'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';

export default function PricingPage() {
  const [selectedPlan, setSelectedPlan] = useState<string>('builder');

  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] font-sans pb-20 selection:bg-white selection:text-black">
      {/* Header Navigation with Brand Logo */}
      <Header />

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-4 pt-16 pb-8 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-semibold uppercase tracking-wider mb-6 text-cyan-400">
          BYOK Architecture & Execution Workspace
        </div>
        
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4 max-w-4xl mx-auto leading-tight">
          Your AI. Your code. <br className="hidden sm:inline" />
          <span className="bg-gradient-to-r from-cyan-400 to-teal-400 bg-clip-text text-transparent">
            Your agent.
          </span>
        </h1>

        <p className="text-lg md:text-xl text-[#86868b] max-w-2xl mx-auto mb-6 leading-relaxed">
          Bring your own AI provider. We provide the workspace, skills, memory, execution and tools that turn it into a powerful development agent.
        </p>

        <div className="p-5 rounded-2xl bg-[#1c1c1e] border border-white/10 max-w-xl mx-auto text-sm text-left mb-14 shadow-lg">
          <p className="font-semibold text-white mb-1 flex items-center gap-2">
            <svg className="w-4 h-4 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            No Token Billing Guarantee
          </p>
          <p className="text-xs text-[#86868b] leading-relaxed">
            We never charge token markups. AI provider usage is billed directly by your selected provider (OpenRouter, OpenAI, Anthropic, Gemini).
          </p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left max-w-6xl mx-auto">
          
          {/* FREE PLAN */}
          <div className="relative p-8 rounded-3xl bg-[#1c1c1e] border border-white/10 flex flex-col justify-between backdrop-blur-sm transition duration-300">
            <div>
              <h3 className="text-xl font-bold text-white mb-1">Free</h3>
              <p className="text-xs text-[#86868b] mb-4">Best for trying the platform and personal projects.</p>
              <div className="flex items-baseline gap-1 mb-6">
                <span className="text-4xl font-extrabold text-white">$0</span>
                <span className="text-sm text-[#86868b]">/month</span>
              </div>

              <ul className="space-y-3 text-sm text-white/80 mb-8">
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  1 workspace & 1 connected repository
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  1 active AI connection (BYOK)
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Basic agent access & project memory
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Basic code execution & build validation
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Standard specialist skills
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  7 days run history
                </li>
              </ul>
            </div>

            <Link
              href="/app"
              onClick={() => setSelectedPlan('free')}
              className="w-full py-3.5 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white transition text-center text-sm"
            >
              Get Started Free
            </Link>
          </div>

          {/* BUILDER PLAN (MOST POPULAR) */}
          <div className="relative p-8 rounded-3xl bg-[#1c1c1e] border-2 border-cyan-400 flex flex-col justify-between backdrop-blur-md shadow-2xl transition duration-300 transform md:-translate-y-2">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-cyan-400 text-slate-950">
              Most Popular
            </div>

            <div>
              <h3 className="text-xl font-bold text-white mb-1">Builder</h3>
              <p className="text-xs text-[#86868b] mb-4">Best for serious individual builders & indie hackers.</p>
              <div className="flex items-baseline gap-1 mb-6">
                <span className="text-4xl font-extrabold text-white">$12</span>
                <span className="text-sm text-[#86868b]">/month</span>
              </div>

              <ul className="space-y-3 text-sm text-white/90 mb-8">
                <li className="flex items-center gap-2.5 font-medium text-white">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Up to 5 workspaces & 10 repositories
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Multiple AI provider connections (BYOK)
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Unlimited project memory
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Expanded agent execution & longer runs
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Automatic build/test/fix loops
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Advanced Git operations & environment management
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Priority execution queue & 30 days history
                </li>
              </ul>
            </div>

            <button
              onClick={() => setSelectedPlan('builder')}
              className="w-full py-3.5 px-4 rounded-2xl font-semibold bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 hover:opacity-90 transition text-center text-sm shadow-lg"
            >
              Upgrade to Builder
            </button>
          </div>

          {/* PRO PLAN */}
          <div className="relative p-8 rounded-3xl bg-[#1c1c1e] border border-white/10 flex flex-col justify-between backdrop-blur-sm transition duration-300">
            <div>
              <h3 className="text-xl font-bold text-white mb-1">Pro</h3>
              <p className="text-xs text-[#86868b] mb-4">Best for power users & professional developers.</p>
              <div className="flex items-baseline gap-1 mb-6">
                <span className="text-4xl font-extrabold text-white">$25</span>
                <span className="text-sm text-[#86868b]">/month</span>
              </div>

              <ul className="space-y-3 text-sm text-white/80 mb-8">
                <li className="flex items-center gap-2.5 font-medium text-white">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Unlimited workspaces & repos (fair use)
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Higher execution allowance & sandbox limits
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Advanced security controls
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Extended execution history (90 days)
                </li>
                <li className="flex items-center gap-2.5">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  Early access to advanced agent capabilities
                </li>
              </ul>
            </div>

            <button
              onClick={() => setSelectedPlan('pro')}
              className="w-full py-3.5 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white transition text-center text-sm"
            >
              Upgrade to Pro
            </button>
          </div>

        </div>

        {/* TEAM COMING SOON BANNER */}
        <div className="mt-12 max-w-4xl mx-auto p-6 rounded-3xl bg-[#1c1c1e] border border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 text-left">
          <div>
            <div className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 mb-2">
              COMING SOON
            </div>
            <h4 className="text-lg font-bold text-white">Team Tier &bull; $49/user/month</h4>
            <p className="text-xs text-[#86868b]">
              Shared workspaces, team memory, centralized AI keys, organization permissions & audit logs.
            </p>
          </div>
          <button disabled className="px-4 py-2 rounded-2xl bg-white/5 border border-white/10 text-white/40 text-xs font-medium cursor-not-allowed">
            Join Waitlist
          </button>
        </div>
      </main>
    </div>
  );
}
