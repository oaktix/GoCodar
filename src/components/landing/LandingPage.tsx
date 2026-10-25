'use client';

import React, { useState, Suspense, lazy } from 'react';
import Link from 'next/link';
import { FloatingFigures } from './FloatingFigures';
import BlurText from './BlurText';
import DecryptedText from './DecryptedText';
import GlareHover from './GlareHover';
import { Header } from '@/components/layout/Header';

// Lazy-load heavy Aurora WebGL canvas
const Aurora = lazy(() => import('./Aurora'));

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<'build' | 'byok' | 'memory' | 'deploy'>('build');
  const [selectedPlan, setSelectedPlan] = useState('builder');

  return (
    <div className="min-h-screen bg-[#010120] text-white font-sans antialiased selection:bg-[#ef2cc1]/30 relative overflow-x-hidden">

      {/* 3D Contextual Floating Figures */}
      <FloatingFigures theme="home" />

      {/* Header with GoCodar Logo and Full Navigation Menu */}
      <Header />

      <main className="relative z-10">

        {/* HERO with Aurora Background in Together palette */}
        <section className="relative min-h-[90vh] flex flex-col items-center justify-center text-center px-6 pt-28 pb-16 overflow-hidden">
          <div className="absolute inset-0 z-0 opacity-50">
            <Suspense fallback={null}>
              <Aurora
                colorStops={['#010120', '#260a2c', '#081c2d']}
                amplitude={1.2}
                blend={0.6}
                speed={0.4}
                className="w-full h-full"
              />
            </Suspense>
          </div>

          <div className="absolute inset-0 z-[1] bg-radial-[at_50%_120%] from-transparent to-[#010120] opacity-80 pointer-events-none" />

          <div className="relative z-[2] max-w-[860px] mx-auto">
            <p className="text-xs font-mono font-semibold text-[#c8f6f9] uppercase tracking-[0.2em] mb-5">
              <DecryptedText
                text="The Mobile AI Software Studio"
                animateOn="view"
                speed={30}
                sequential
                className="text-[#c8f6f9]"
              />
            </p>

            <h1 className="text-5xl sm:text-7xl font-semibold tracking-tight text-white leading-[1.06] mb-7">
              <BlurText
                text="Build software."
                delay={80}
                direction="top"
                animateBy="words"
                stepDuration={0.45}
              />
              <br />
              <span className="bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] bg-clip-text text-transparent">
                No experience needed.
              </span>
            </h1>

            <p className="text-xl sm:text-2xl text-white/60 max-w-2xl mx-auto font-normal leading-relaxed mb-10 text-pretty">
              Your AI. Your code. Your agent. Bring your own AI provider — we provide the workspace, skills, memory, execution and tools that turn it into a powerful development agent.
            </p>

            <div className="flex items-center justify-center flex-wrap gap-4">
              <Link
                href="/app"
                className="px-6 py-3.5 rounded bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] hover:opacity-90 text-white font-mono text-xs uppercase tracking-wider font-semibold transition shadow-xl shadow-[#ef2cc1]/20 active:scale-95"
              >
                START YOUR FIRST PROJECT
              </Link>
              <Link
                href="/pricing"
                className="px-6 py-3.5 rounded bg-[#c8f6f9] text-black font-mono text-xs uppercase tracking-wider font-semibold hover:opacity-90 transition active:scale-95"
              >
                VIEW PRICING PLANS
              </Link>
            </div>
          </div>
        </section>

        {/* 3 Steps with GlareHover cards */}
        <section className="max-w-[980px] mx-auto px-6 py-20 border-t border-white/10">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-semibold text-[#86868b] uppercase tracking-widest mb-2">Simplicity First</p>
            <h2 className="text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              From idea to live app in three steps.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
            {[
              { n: '01', color: '#2997ff', title: 'Create New or Connect Existing', body: 'Start a brand-new project from scratch in plain English, or connect any existing GitHub repository to edit it on the go.' },
              { n: '02', color: '#30d158', title: 'AI Team Builds & Tests', body: 'Specialist AI agents write code, fix compilation errors automatically up to 10 iterations, and test everything — you just review results.' },
              { n: '03', color: '#bf5af2', title: 'Launch to the World', body: 'Commit directly to GitHub and deploy to the web with one tap from your phone. Your app goes live in minutes, not hours.' },
            ].map(({ n, color, title, body }) => (
              <GlareHover
                key={n}
                glareColor={color}
                glareOpacity={0.12}
                className="bg-[#161617]/90 backdrop-blur-sm border border-white/10 rounded-2xl p-8 cursor-default transition-transform hover:-translate-y-1 duration-300"
              >
                <span className="text-3xl font-semibold mb-4 block" style={{ color }}>{n}</span>
                <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
                <p className="text-sm text-[#86868b] leading-relaxed">{body}</p>
              </GlareHover>
            ))}
          </div>

          <div className="text-center">
            <Link href="/how-it-works" className="text-xs text-[#2997ff] font-medium hover:underline">
              Read the full technical step-by-step guide &rarr;
            </Link>
          </div>
        </section>

        {/* Commercial Pricing Plans Section (Integrated into Homepage) */}
        <section className="max-w-[1020px] mx-auto px-6 py-20 border-t border-white/10">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-semibold uppercase tracking-wider mb-4 text-[#2997ff]">
              Commercial Pricing
            </div>
            <h2 className="text-3xl sm:text-4xl font-semibold text-white tracking-tight mb-3">
              Simple, transparent BYOK pricing.
            </h2>
            <p className="text-sm text-[#86868b]">
              Zero token markups. You pay your AI provider directly. We charge only for the workspace, memory, execution, and specialist skills.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
            
            {/* FREE PLAN */}
            <div className="relative p-8 rounded-3xl bg-[#161617]/90 border border-white/10 flex flex-col justify-between backdrop-blur-sm transition duration-300">
              <div>
                <h3 className="text-xl font-bold text-white mb-1">Free</h3>
                <p className="text-xs text-[#86868b] mb-4">Best for trying the platform and personal projects.</p>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-4xl font-extrabold text-white">$0</span>
                  <span className="text-xs text-[#86868b]">/month</span>
                </div>

                <ul className="space-y-3 text-xs text-white/80 mb-8">
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    1 workspace & 1 connected repository
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    1 active AI connection (BYOK)
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Basic agent access & project memory
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Basic code execution & build validation
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    7 days run history
                  </li>
                </ul>
              </div>

              <Link
                href="/app"
                className="w-full py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white transition text-center text-xs"
              >
                Get Started Free
              </Link>
            </div>

            {/* BUILDER PLAN (MOST POPULAR) */}
            <div className="relative p-8 rounded-3xl bg-[#1c1c1e] border-2 border-[#2997ff] flex flex-col justify-between backdrop-blur-md shadow-2xl transition duration-300 transform md:-translate-y-2">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#2997ff] text-white">
                Most Popular
              </div>

              <div>
                <h3 className="text-xl font-bold text-white mb-1">Builder</h3>
                <p className="text-xs text-[#86868b] mb-4">Best for serious individual builders & indie hackers.</p>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-4xl font-extrabold text-white">$12</span>
                  <span className="text-xs text-[#86868b]">/month</span>
                </div>

                <ul className="space-y-3 text-xs text-white/90 mb-8">
                  <li className="flex items-center gap-2 font-medium text-white">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Up to 5 workspaces & 10 repositories
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Multiple AI provider connections (BYOK)
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Unlimited project memory
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Expanded agent execution & longer runs
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Automatic build/test/fix loops
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Priority execution queue & 30 days history
                  </li>
                </ul>
              </div>

              <Link
                href="/pricing"
                className="w-full py-3 px-4 rounded-2xl font-semibold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-center text-xs shadow-lg"
              >
                Upgrade to Builder
              </Link>
            </div>

            {/* PRO PLAN */}
            <div className="relative p-8 rounded-3xl bg-[#161617]/90 border border-white/10 flex flex-col justify-between backdrop-blur-sm transition duration-300">
              <div>
                <h3 className="text-xl font-bold text-white mb-1">Pro</h3>
                <p className="text-xs text-[#86868b] mb-4">Best for power users & professional developers.</p>
                <div className="flex items-baseline gap-1 mb-6">
                  <span className="text-4xl font-extrabold text-white">$25</span>
                  <span className="text-xs text-[#86868b]">/month</span>
                </div>

                <ul className="space-y-3 text-xs text-white/80 mb-8">
                  <li className="flex items-center gap-2 font-medium text-white">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Unlimited workspaces & repos (fair use)
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Higher execution allowance & sandbox limits
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Advanced security controls
                  </li>
                  <li className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#2997ff] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Extended execution history (90 days)
                  </li>
                </ul>
              </div>

              <Link
                href="/pricing"
                className="w-full py-3 px-4 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white transition text-center text-xs"
              >
                Upgrade to Pro
              </Link>
            </div>

          </div>
        </section>

        {/* Capability Tabs */}
        <section className="max-w-[980px] mx-auto px-6 py-20 border-t border-white/10">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold text-[#86868b] uppercase tracking-widest mb-2">Built for Trailblazers</p>
            <h2 className="text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              Everything you need to create software on the go.
            </h2>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap justify-center gap-2 sm:gap-6 border-b border-white/10 pb-4 mb-8 overflow-x-auto max-w-full">
            {([
              { id: 'build',  label: 'Auto Build & Repair' },
              { id: 'byok',   label: 'Use Any AI Model' },
              { id: 'memory', label: 'Remembers Your Rules' },
              { id: 'deploy', label: 'One-Tap Launch' },
            ] as const).map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`text-xs sm:text-sm font-medium transition-colors whitespace-nowrap px-3 py-2 rounded-xl border ${
                  activeTab === tab.id
                    ? 'text-white bg-[#2997ff]/20 border-[#2997ff] font-semibold'
                    : 'text-[#86868b] border-transparent hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <GlareHover
            glareColor="#2997ff"
            glareOpacity={0.1}
            className="bg-[#161617]/80 backdrop-blur-sm border border-white/10 rounded-2xl p-8 text-sm leading-relaxed mb-8 min-h-[130px] cursor-default"
          >
            {activeTab === 'build' && (
              <div>
                <h3 className="text-xl font-semibold text-white mb-2">Self-Healing Code Engine</h3>
                <p className="text-[#86868b]">You never have to debug compiler errors or trace stack traces. If something fails, GoCodar catches the issue, analyzes what went wrong, and automatically fixes the code — up to 10 automated retry iterations. You only see the final, working result.</p>
              </div>
            )}
            {activeTab === 'byok' && (
              <div>
                <h3 className="text-xl font-semibold text-white mb-2">Bring Your Favorite AI Models</h3>
                <p className="text-[#86868b]">Connect your OpenAI, Anthropic, Google Gemini, or OpenRouter API keys. Your keys remain completely encrypted at rest using AES-256-GCM and are never transmitted to GoCodar servers. You pay AI providers directly — GoCodar just orchestrates them.</p>
              </div>
            )}
            {activeTab === 'memory' && (
              <div>
                <h3 className="text-xl font-semibold text-white mb-2">Smart Project Memory</h3>
                <p className="text-[#86868b]">Unlike generic AI chats that forget everything, GoCodar saves your app requirements, design style, and key decisions right inside your repository. Every new request stays consistent with your vision — no need to re-explain context every session.</p>
              </div>
            )}
            {activeTab === 'deploy' && (
              <div>
                <h3 className="text-xl font-semibold text-white mb-2">Direct GitHub & Web Publishing</h3>
                <p className="text-[#86868b]">Your code belongs to you. GoCodar commits every change directly to your personal GitHub repository. Publish a live web link to Vercel or Netlify with a single tap from your phone — no terminal, no local environment, no DevOps needed.</p>
              </div>
            )}
          </GlareHover>
        </section>

        {/* FAQ Summary */}
        <section className="max-w-[980px] mx-auto px-6 py-20 border-t border-white/10">
          <div className="flex items-center justify-between mb-10">
            <h2 className="text-3xl font-semibold text-white tracking-tight">Beginner FAQ</h2>
            <Link href="/faq" className="text-xs text-[#2997ff] font-medium hover:underline">
              View all FAQs &rarr;
            </Link>
          </div>

          <div className="divide-y divide-white/10 text-sm">
            {[
              { q: 'Can I work on existing coding projects?', a: 'Yes! Connect any existing GitHub repository. Your AI agents will read your codebase, understand your project, and help you edit code, fix bugs, or add new features — all from your phone.' },
              { q: 'What is BYOK (Bring Your Own Key)?', a: 'You bring your own AI API credentials from providers like OpenRouter, OpenAI, Anthropic, or Google Gemini. Your keys are encrypted at rest using AES-256-GCM and never transmitted to GoCodar.' },
              { q: 'How does GoCodar handle compiler errors?', a: 'The Build-Fix Loop automatically catches log tracebacks and fixes code — no terminal access needed, no manual debugging. It retries up to 10 iterations without you touching a line.' },
            ].map(({ q, a }, i) => (
              <div key={i} className="py-7">
                <h3 className="font-semibold text-white text-base mb-2">{q}</h3>
                <p className="text-[#86868b] leading-relaxed">{a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Together.ai Signature Wordmark Banner */}
      <div className="w-full overflow-hidden py-10 select-none pointer-events-none opacity-[0.06] text-center font-bold tracking-tighter text-[13vw] leading-none text-white whitespace-nowrap border-b border-white/5 font-mono">
        GOCODAR.AI
      </div>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 py-10 max-w-[980px] mx-auto px-6 text-xs text-white/50 font-mono uppercase tracking-wider flex flex-col sm:flex-row justify-between items-center gap-3">
        <div>GoCodar &mdash; The Mobile AI Software Studio</div>
        <div className="flex items-center gap-4">
          <Link href="/terms" className="hover:text-white transition">Terms of Service</Link>
          <Link href="/privacy" className="hover:text-white transition">Privacy Policy</Link>
          <span>Copyright &copy; 2026 GoCodar Inc.</span>
        </div>
      </footer>
    </div>
  );
}
