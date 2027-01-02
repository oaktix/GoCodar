'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';

export default function PricingPage() {
  const [selectedPlan, setSelectedPlan] = useState<string>('builder');

  return (
    <div className="min-h-screen bg-canvas text-ink font-sans selection:bg-action selection:text-on-action">
      {/* Header Navigation with Brand Logo */}
      <Header />

      <main>
        {/* Hero Section */}
        <section className="bg-canvas py-20 md:py-24">
          <div className="max-w-7xl mx-auto px-4 text-center">
            <p className="text-sm font-normal text-ink-muted mb-6">
              BYOK Architecture & Execution Workspace
            </p>

            <h1 className="text-4xl md:text-6xl font-semibold tracking-tight mb-4 max-w-4xl mx-auto leading-tight">
              Your AI. Your code. <br className="hidden sm:inline" />
              <span className="text-action">
                Your agent.
              </span>
            </h1>

            <p className="text-lg md:text-xl text-ink-soft max-w-2xl mx-auto mb-8 leading-relaxed">
              Bring your own AI provider. We provide the workspace, skills, memory, execution and tools that turn it into a powerful development agent.
            </p>

            <div className="p-5 rounded-lg bg-parchment max-w-xl mx-auto text-sm text-left">
              <p className="font-semibold text-ink mb-1 flex items-center gap-2">
                <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                No Token Billing Guarantee
              </p>
              <p className="text-xs text-ink-muted leading-relaxed">
                We never charge token markups. AI provider usage is billed directly by your selected provider (OpenRouter, OpenAI, Anthropic, Gemini).
              </p>
            </div>
          </div>
        </section>

        {/* Pricing Cards Section */}
        <section className="bg-parchment py-20 md:py-24">
          <div className="max-w-6xl mx-auto px-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left items-start">

              {/* FREE PLAN */}
              <div className="relative p-6 rounded-lg bg-card border border-hairline flex flex-col justify-between transition duration-300">
                <div>
                  <h3 className="text-xl font-semibold text-ink mb-1">Free</h3>
                  <p className="text-xs text-ink-muted mb-4">Best for trying the platform and personal projects.</p>
                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="text-4xl font-semibold text-ink">$0</span>
                    <span className="text-sm text-ink-muted">/month</span>
                  </div>

                  <ul className="space-y-3 text-sm text-ink-soft mb-8">
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      1 workspace & 1 connected repository
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      1 active AI connection (BYOK)
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Basic agent access & project memory
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Basic code execution & build validation
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Standard specialist skills
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      7 days run history
                    </li>
                  </ul>
                </div>

                <Link
                  href="/app"
                  onClick={() => setSelectedPlan('free')}
                  className="inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] text-[17px] font-normal hover:bg-parchment transition text-center"
                >
                  Get Started Free
                </Link>
              </div>

              {/* BUILDER PLAN (MOST POPULAR) */}
              <div className="relative p-6 rounded-lg bg-card border-2 border-action flex flex-col justify-between transition duration-300 md:-translate-y-2">
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-normal bg-action text-on-action">
                  Most popular
                </div>

                <div>
                  <h3 className="text-xl font-semibold text-ink mb-1">Builder</h3>
                  <p className="text-xs text-ink-muted mb-4">Best for serious individual builders & indie hackers.</p>
                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="text-4xl font-semibold text-ink">$12</span>
                    <span className="text-sm text-ink-muted">/month</span>
                  </div>

                  <ul className="space-y-3 text-sm text-ink mb-8">
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Up to 5 workspaces & 10 repositories
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Multiple AI provider connections (BYOK)
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Unlimited project memory
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Expanded agent execution & longer runs
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Automatic build/test/fix loops
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Advanced Git operations & environment management
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Priority execution queue & 30 days history
                    </li>
                  </ul>
                </div>

                <button
                  onClick={() => setSelectedPlan('builder')}
                  className="inline-flex items-center justify-center rounded-full bg-action text-on-action px-[22px] py-[11px] text-[17px] font-normal w-full text-center"
                >
                  Upgrade to Builder
                </button>
              </div>

              {/* PRO PLAN */}
              <div className="relative p-6 rounded-lg bg-card border border-hairline flex flex-col justify-between transition duration-300">
                <div>
                  <h3 className="text-xl font-semibold text-ink mb-1">Pro</h3>
                  <p className="text-xs text-ink-muted mb-4">Best for power users & professional developers.</p>
                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="text-4xl font-semibold text-ink">$25</span>
                    <span className="text-sm text-ink-muted">/month</span>
                  </div>

                  <ul className="space-y-3 text-sm text-ink-soft mb-8">
                    <li className="flex items-center gap-2.5 text-ink">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Unlimited workspaces & repos (fair use)
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Higher execution allowance & sandbox limits
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Advanced security controls
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Extended execution history (90 days)
                    </li>
                    <li className="flex items-center gap-2.5">
                      <svg className="w-4 h-4 text-action shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Early access to advanced agent capabilities
                    </li>
                  </ul>
                </div>

                <button
                  onClick={() => setSelectedPlan('pro')}
                  className="inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] text-[17px] font-normal hover:bg-parchment transition text-center w-full"
                >
                  Upgrade to Pro
                </button>
              </div>

            </div>
          </div>
        </section>

        {/* TEAM COMING SOON BANNER */}
        <section className="bg-tile-black text-on-tile py-20 md:py-24">
          <div className="max-w-4xl mx-auto px-4">
            <div className="p-6 rounded-lg bg-tile-dark flex flex-col md:flex-row items-center justify-between gap-4 text-left">
              <div>
                <div className="inline-block px-2.5 py-0.5 rounded-full text-xs font-normal border border-sky text-sky mb-2">
                  Coming soon
                </div>
                <h4 className="text-lg font-semibold text-on-tile">Team Tier &bull; $49/user/month</h4>
                <p className="text-xs text-on-tile-muted">
                  Shared workspaces, team memory, centralized AI keys, organization permissions & audit logs.
                </p>
              </div>
              <button disabled className="inline-flex items-center justify-center rounded-full border border-sky text-sky bg-transparent px-[22px] py-[11px] text-[17px] font-normal opacity-50 cursor-not-allowed">
                Join Waitlist
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
