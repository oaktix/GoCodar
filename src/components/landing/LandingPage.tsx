'use client';

import React, { useState, Suspense, lazy } from 'react';
import Link from 'next/link';
import { FloatingFigures } from './FloatingFigures';
import BlurText from './BlurText';
import DecryptedText from './DecryptedText';
import GlareHover from './GlareHover';

// Lazy-load heavy Aurora WebGL canvas
const Aurora = lazy(() => import('./Aurora'));

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<'build' | 'byok' | 'memory' | 'deploy'>('build');

  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] font-sans antialiased selection:bg-white selection:text-black bg-grid-texture relative overflow-x-hidden">

      {/* 3D Contextual Floating Figures */}
      <FloatingFigures theme="home" />

      {/* ── Header ── */}
      <header className="fixed inset-x-0 top-0 z-50 bg-black/60 backdrop-blur-2xl border-b border-white/10">
        <div className="max-w-[1020px] mx-auto px-6 h-14 flex items-center justify-between">
          <span className="font-semibold text-lg tracking-tight text-white">GoCodar</span>
          <nav className="hidden sm:flex items-center space-x-7 text-[13px] text-[#86868b]">
            <Link href="/overview"     className="hover:text-white transition-colors">Overview</Link>
            <Link href="/how-it-works" className="hover:text-white transition-colors">How it Works</Link>
            <Link href="/features"     className="hover:text-white transition-colors">Features</Link>
            <Link href="/faq"          className="hover:text-white transition-colors">Beginner FAQ</Link>
          </nav>
          <Link href="/app" className="bg-white hover:bg-[#e8e8ed] text-black text-xs font-semibold px-4 py-2 rounded-full transition-all">
            Start Coding Free
          </Link>
        </div>
      </header>

      <main className="relative z-10">

        {/* ── HERO with Aurora Background ── */}
        <section className="relative min-h-[90vh] flex flex-col items-center justify-center text-center px-6 pt-28 pb-16 overflow-hidden">
          {/* Aurora canvas fills the hero */}
          <div className="absolute inset-0 z-0 opacity-60">
            <Suspense fallback={null}>
              <Aurora
                colorStops={['#000000', '#0a2a5e', '#0d4f3c']}
                amplitude={1.2}
                blend={0.6}
                speed={0.4}
                className="w-full h-full"
              />
            </Suspense>
          </div>

          {/* Radial vignette over aurora */}
          <div className="absolute inset-0 z-[1] bg-radial-[at_50%_120%] from-transparent to-black opacity-80 pointer-events-none" />

          <div className="relative z-[2] max-w-[860px] mx-auto">
            <p className="text-xs font-semibold text-[#86868b] uppercase tracking-[0.2em] mb-5">
              <DecryptedText
                text="The Mobile AI Software Studio"
                animateOn="view"
                speed={30}
                sequential
                className="text-[#86868b]"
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
              <BlurText
                text="No experience needed."
                delay={100}
                direction="top"
                animateBy="words"
                stepDuration={0.45}
                className="text-[#2997ff]"
              />
            </h1>

            <p className="text-xl sm:text-2xl text-[#86868b] max-w-2xl mx-auto font-normal leading-relaxed mb-10 text-pretty">
              GoCodar is your personal AI studio in your pocket. Build brand-new apps from scratch or connect your existing GitHub repositories to edit and expand projects — directly from your phone.
            </p>

            <div className="flex items-center justify-center flex-wrap gap-5">
              <Link href="/app" className="bg-[#2997ff] hover:bg-[#0077ed] text-white font-semibold px-8 py-3.5 rounded-full transition-all text-base shadow-lg shadow-[#2997ff]/20">
                Start Your First Project
              </Link>
              <Link href="/overview" className="text-[#2997ff] hover:underline flex items-center gap-1 font-medium">
                Explore Overview <span>›</span>
              </Link>
            </div>
          </div>
        </section>

        {/* ── 3 Steps with GlareHover cards ── */}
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
              Read the full technical step-by-step guide →
            </Link>
          </div>
        </section>

        {/* ── Capability Tabs ── */}
        <section className="max-w-[980px] mx-auto px-6 py-20 border-t border-white/10">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-semibold text-[#86868b] uppercase tracking-widest mb-2">Built for Trailblazers</p>
            <h2 className="text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              Everything you need to create software on the go.
            </h2>
          </div>

          <div className="flex justify-center space-x-6 border-b border-white/10 pb-4 mb-8 overflow-x-auto">
            {([
              { id: 'build',  label: 'Auto Build & Repair' },
              { id: 'byok',   label: 'Use Any AI Model' },
              { id: 'memory', label: 'Remembers Your Rules' },
              { id: 'deploy', label: 'One-Tap Launch' },
            ] as const).map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap pb-4 border-b-2 ${
                  activeTab === tab.id
                    ? 'text-white border-white font-semibold'
                    : 'text-[#86868b] border-transparent hover:text-white'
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

          <div className="text-center">
            <Link href="/features" className="text-xs text-[#2997ff] font-medium hover:underline">
              View full platform features & security specs →
            </Link>
          </div>
        </section>

        {/* ── FAQ Summary ── */}
        <section className="max-w-[980px] mx-auto px-6 py-20 border-t border-white/10">
          <div className="flex items-center justify-between mb-10">
            <h2 className="text-3xl font-semibold text-white tracking-tight">Beginner FAQ</h2>
            <Link href="/faq" className="text-xs text-[#2997ff] font-medium hover:underline">
              View all FAQs →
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

      {/* ── Footer ── */}
      <footer className="relative z-10 border-t border-white/10 py-10 max-w-[980px] mx-auto px-6 text-xs text-[#86868b] flex flex-col sm:flex-row justify-between items-center gap-3">
        <div>GoCodar — The Mobile AI Software Studio</div>
        <div>Copyright © 2026 GoCodar Inc. All rights reserved.</div>
      </footer>
    </div>
  );
}
