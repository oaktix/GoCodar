'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function PricingPage() {
  const [activeTheme, setActiveTheme] = useState<'ember' | 'forest' | 'teal' | 'ocean'>('teal');
  const [selectedPlan, setSelectedPlan] = useState<string>('builder');

  const themeClasses: Record<string, { bg: string; accent: string; cardBorder: string; badgeBg: string }> = {
    ember: {
      bg: 'bg-neutral-950 text-amber-50',
      accent: 'from-amber-500 to-rose-600',
      cardBorder: 'border-amber-500/30 hover:border-amber-500',
      badgeBg: 'bg-amber-500 text-black',
    },
    forest: {
      bg: 'bg-emerald-950 text-emerald-50',
      accent: 'from-emerald-500 to-teal-600',
      cardBorder: 'border-emerald-500/30 hover:border-emerald-500',
      badgeBg: 'bg-emerald-400 text-slate-950',
    },
    teal: {
      bg: 'bg-slate-950 text-cyan-50',
      accent: 'from-cyan-500 to-teal-500',
      cardBorder: 'border-cyan-500/30 hover:border-cyan-400',
      badgeBg: 'bg-cyan-400 text-slate-950',
    },
    ocean: {
      bg: 'bg-slate-900 text-blue-50',
      accent: 'from-blue-500 to-indigo-600',
      cardBorder: 'border-blue-500/30 hover:border-blue-400',
      badgeBg: 'bg-blue-500 text-white',
    },
  };

  const currentTheme = themeClasses[activeTheme];

  return (
    <div className={`min-h-screen ${currentTheme.bg} transition-colors duration-300 font-sans pb-20`}>
      {/* Header Navigation */}
      <header className="max-w-7xl mx-auto px-4 py-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
        <Link href="/" className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <span className={`bg-gradient-to-r ${currentTheme.accent} bg-clip-text text-transparent`}>
            GoCoder
          </span>
        </Link>

        {/* Theme Selector */}
        <div className="flex items-center gap-2 text-xs bg-white/5 p-1 rounded-lg border border-white/10">
          <span className="px-2 text-white/50">Theme:</span>
          {(['teal', 'ember', 'forest', 'ocean'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setActiveTheme(t)}
              className={`px-2.5 py-1 rounded-md capitalize font-medium transition ${
                activeTheme === t ? 'bg-white/20 text-white shadow-sm' : 'text-white/60 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-7xl mx-auto px-4 pt-12 pb-8 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-semibold uppercase tracking-wider mb-6 text-white/80">
          BYOK Architecture & Execution Workspace
        </div>
        
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4 max-w-4xl mx-auto leading-tight">
          Your AI. Your code. <br className="hidden sm:inline" />
          <span className={`bg-gradient-to-r ${currentTheme.accent} bg-clip-text text-transparent`}>
            Your agent.
          </span>
        </h1>

        <p className="text-lg md:text-xl text-white/70 max-w-2xl mx-auto mb-6 leading-relaxed">
          Bring your own AI provider. We provide the workspace, skills, memory, execution and tools that turn it into a powerful development agent.
        </p>

        <div className="p-4 rounded-xl bg-white/5 border border-white/10 max-w-xl mx-auto text-sm text-white/80 text-left mb-12">
          <p className="font-semibold text-white mb-1">💡 No Token Billing Guarantee</p>
          <p className="text-xs text-white/60">
            We never charge token markups. AI provider usage is billed directly by your selected provider (OpenRouter, OpenAI, Anthropic, Gemini).
          </p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left max-w-6xl mx-auto">
          
          {/* FREE PLAN */}
          <div className={`relative p-8 rounded-2xl bg-white/5 border ${currentTheme.cardBorder} flex flex-col justify-between backdrop-blur-sm transition duration-300`}>
            <div>
              <h3 className="text-xl font-bold text-white mb-1">Free</h3>
              <p className="text-xs text-white/60 mb-4">Best for trying the platform and personal projects.</p>
              <div className="flex items-baseline gap-1 mb-6">
                <span className="text-4xl font-extrabold text-white">$0</span>
                <span className="text-sm text-white/60">/month</span>
              </div>

              <ul className="space-y-3 text-sm text-white/80 mb-8">
                <li className="flex items-center gap-2">✓ 1 workspace & 1 connected repository</li>
                <li className="flex items-center gap-2">✓ 1 active AI connection (BYOK)</li>
                <li className="flex items-center gap-2">✓ Basic agent access & project memory</li>
                <li className="flex items-center gap-2">✓ Basic code execution & build validation</li>
                <li className="flex items-center gap-2">✓ Standard specialist skills</li>
                <li className="flex items-center gap-2">✓ 7 days run history</li>
              </ul>
            </div>

            <button
              onClick={() => setSelectedPlan('free')}
              className="w-full py-3 px-4 rounded-xl font-semibold bg-white/10 hover:bg-white/20 text-white transition text-center text-sm"
            >
              Get Started Free
            </button>
          </div>

          {/* BUILDER PLAN (MOST POPULAR) */}
          <div className={`relative p-8 rounded-2xl bg-white/10 border-2 border-cyan-400 flex flex-col justify-between backdrop-blur-md shadow-2xl transition duration-300 transform md:-translate-y-2`}>
            <div className={`absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${currentTheme.badgeBg}`}>
              Most Popular
            </div>

            <div>
              <h3 className="text-xl font-bold text-white mb-1">Builder</h3>
              <p className="text-xs text-white/60 mb-4">Best for serious individual builders & indie hackers.</p>
              <div className="flex items-baseline gap-1 mb-6">
                <span className="text-4xl font-extrabold text-white">$12</span>
                <span className="text-sm text-white/60">/month</span>
              </div>

              <ul className="space-y-3 text-sm text-white/90 mb-8">
                <li className="flex items-center gap-2 font-medium text-white">✓ Up to 5 workspaces & 10 repositories</li>
                <li className="flex items-center gap-2">✓ Multiple AI provider connections (BYOK)</li>
                <li className="flex items-center gap-2">✓ Unlimited project memory</li>
                <li className="flex items-center gap-2">✓ Expanded agent execution & longer runs</li>
                <li className="flex items-center gap-2">✓ Automatic build/test/fix loops</li>
                <li className="flex items-center gap-2">✓ Advanced Git operations & attachments</li>
                <li className="flex items-center gap-2">✓ Priority execution queue</li>
                <li className="flex items-center gap-2">✓ 30 days run history</li>
              </ul>
            </div>

            <button
              onClick={() => setSelectedPlan('builder')}
              className={`w-full py-3 px-4 rounded-xl font-semibold bg-gradient-to-r ${currentTheme.accent} text-slate-950 transition hover:opacity-90 text-center text-sm shadow-lg`}
            >
              Upgrade to Builder
            </button>
          </div>

          {/* PRO PLAN */}
          <div className={`relative p-8 rounded-2xl bg-white/5 border ${currentTheme.cardBorder} flex flex-col justify-between backdrop-blur-sm transition duration-300`}>
            <div>
              <h3 className="text-xl font-bold text-white mb-1">Pro</h3>
              <p className="text-xs text-white/60 mb-4">Best for power users & professional developers.</p>
              <div className="flex items-baseline gap-1 mb-6">
                <span className="text-4xl font-extrabold text-white">$25</span>
                <span className="text-sm text-white/60">/month</span>
              </div>

              <ul className="space-y-3 text-sm text-white/80 mb-8">
                <li className="flex items-center gap-2 font-medium text-white">✓ Unlimited workspaces & repos (fair use)</li>
                <li className="flex items-center gap-2">✓ Higher execution allowance & sandbox limits</li>
                <li className="flex items-center gap-2">✓ Advanced security controls</li>
                <li className="flex items-center gap-2">✓ Extended execution history (90 days)</li>
                <li className="flex items-center gap-2">✓ Larger project context & high attachment limits</li>
                <li className="flex items-center gap-2">✓ Early access to advanced agent capabilities</li>
              </ul>
            </div>

            <button
              onClick={() => setSelectedPlan('pro')}
              className="w-full py-3 px-4 rounded-xl font-semibold bg-white/10 hover:bg-white/20 text-white transition text-center text-sm"
            >
              Upgrade to Pro
            </button>
          </div>

        </div>

        {/* TEAM COMING SOON BANNER */}
        <div className="mt-12 max-w-4xl mx-auto p-6 rounded-2xl bg-white/5 border border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 text-left">
          <div>
            <div className="inline-block px-2.5 py-0.5 rounded text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 mb-2">
              COMING SOON
            </div>
            <h4 className="text-lg font-bold text-white">Team Tier • $49/user/month</h4>
            <p className="text-xs text-white/60">
              Shared workspaces, team memory, centralized AI keys, organization permissions & audit logs.
            </p>
          </div>
          <button disabled className="px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/40 text-xs font-medium cursor-not-allowed">
            Join Waitlist
          </button>
        </div>
      </main>
    </div>
  );
}
