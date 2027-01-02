'use client';

import { useState } from 'react';
import Link from 'next/link';
import BlurText from './BlurText';
import { Header } from '@/components/layout/Header';

const btnPrimary =
  'inline-flex items-center justify-center rounded-full bg-action text-on-action px-[22px] py-[11px] text-[17px] font-normal';
const btnGhost =
  'inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] text-[17px] font-normal';
const btnGhostOnDark =
  'inline-flex items-center justify-center rounded-full border border-sky text-sky bg-transparent px-[22px] py-[11px] text-[17px] font-normal';

function Check({ className }: { className: string }) {
  return (
    <svg className={`w-4 h-4 shrink-0 ${className}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  );
}

const steps = [
  { n: '01', title: 'Create New or Connect Existing', body: 'Start a brand-new project from scratch in plain English, or connect any existing GitHub repository to edit it on the go.' },
  { n: '02', title: 'AI Team Builds & Tests', body: 'Specialist AI agents write code, fix compilation errors automatically up to 10 iterations, and test everything — you just review results.' },
  { n: '03', title: 'Launch to the World', body: 'Commit directly to GitHub and deploy to the web with one tap from your phone. Your app goes live in minutes, not hours.' },
];

const plans = [
  {
    key: 'free',
    name: 'Free',
    desc: 'Best for trying the platform and personal projects.',
    price: '$0',
    featured: false,
    popular: false,
    features: [
      '1 workspace & 1 connected repository',
      '1 active AI connection (BYOK)',
      'Basic agent access & project memory',
      'Basic code execution & build validation',
      '7 days run history',
    ],
    cta: { label: 'Get Started Free', href: '/app', variant: 'ghost' as const },
  },
  {
    key: 'builder',
    name: 'Builder',
    desc: 'Best for serious individual builders & indie hackers.',
    price: '$12',
    featured: true,
    popular: true,
    features: [
      'Up to 5 workspaces & 10 repositories',
      'Multiple AI provider connections (BYOK)',
      'Unlimited project memory',
      'Expanded agent execution & longer runs',
      'Automatic build/test/fix loops',
      'Priority execution queue & 30 days history',
    ],
    cta: { label: 'Upgrade to Builder', href: '/pricing', variant: 'primary' as const },
  },
  {
    key: 'pro',
    name: 'Pro',
    desc: 'Best for power users & professional developers.',
    price: '$25',
    featured: false,
    popular: false,
    features: [
      'Unlimited workspaces & repos (fair use)',
      'Higher execution allowance & sandbox limits',
      'Advanced security controls',
      'Extended execution history (90 days)',
    ],
    cta: { label: 'Upgrade to Pro', href: '/pricing', variant: 'ghost' as const },
  },
];

const tabContent = {
  build: {
    label: 'Auto Build & Repair',
    title: 'Self-Healing Code Engine',
    body: 'You never have to debug compiler errors or trace stack traces. If something fails, GoCodar catches the issue, analyzes what went wrong, and automatically fixes the code — up to 10 automated retry iterations. You only see the final, working result.',
  },
  byok: {
    label: 'Use Any AI Model',
    title: 'Bring Your Favorite AI Models',
    body: 'Connect your OpenAI, Anthropic, Google Gemini, or OpenRouter API keys. Your keys remain completely encrypted at rest using AES-256-GCM and are never transmitted to GoCodar servers. You pay AI providers directly — GoCodar just orchestrates them.',
  },
  memory: {
    label: 'Remembers Your Rules',
    title: 'Smart Project Memory',
    body: 'Unlike generic AI chats that forget everything, GoCodar saves your app requirements, design style, and key decisions right inside your repository. Every new request stays consistent with your vision — no need to re-explain context every session.',
  },
  deploy: {
    label: 'One-Tap Launch',
    title: 'Direct GitHub & Web Publishing',
    body: 'Your code belongs to you. GoCodar commits every change directly to your personal GitHub repository. Publish a live web link to Vercel or Netlify with a single tap from your phone — no terminal, no local environment, no DevOps needed.',
  },
};

const faqs = [
  { q: 'Can I work on existing coding projects?', a: 'Yes! Connect any existing GitHub repository. Your AI agents will read your codebase, understand your project, and help you edit code, fix bugs, or add new features — all from your phone.' },
  { q: 'What is BYOK (Bring Your Own Key)?', a: 'You bring your own AI API credentials from providers like OpenRouter, OpenAI, Anthropic, or Google Gemini. Your keys are encrypted at rest using AES-256-GCM and never transmitted to GoCodar.' },
  { q: 'How does GoCodar handle compiler errors?', a: 'The Build-Fix Loop automatically catches log tracebacks and fixes code — no terminal access needed, no manual debugging. It retries up to 10 iterations without you touching a line.' },
];

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<'build' | 'byok' | 'memory' | 'deploy'>('build');

  return (
    <div className="min-h-screen bg-canvas text-ink font-sans antialiased overflow-x-hidden">

      {/* Global nav */}
      <Header />

      <main>

        {/* HERO — full-bleed dark tile */}
        <section className="bg-tile-black text-on-tile px-6 pt-28 md:pt-32 pb-20 md:pb-24 text-center">
          <div className="max-w-[860px] mx-auto">
            <p className="text-sm font-normal text-on-tile-muted mb-5">
              <BlurText
                text="The Mobile AI Software Studio"
                delay={30}
                direction="top"
                animateBy="words"
                stepDuration={0.4}
              />
            </p>

            <h1 className="text-5xl sm:text-7xl font-semibold leading-[1.06] mb-7">
              <BlurText
                text="Build software."
                delay={80}
                direction="top"
                animateBy="words"
                stepDuration={0.45}
              />
              <br />
              <span>No experience needed.</span>
            </h1>

            <p className="text-xl sm:text-2xl text-on-tile-muted max-w-2xl mx-auto font-normal leading-relaxed mb-10 text-pretty">
              Your AI. Your code. Your agent. Bring your own AI provider — we provide the workspace, skills, memory, execution and tools that turn it into a powerful development agent.
            </p>

            <div className="flex items-center justify-center flex-wrap gap-4">
              <Link href="/app" className={btnPrimary}>
                Start your first project
              </Link>
              <Link href="/pricing" className={btnGhostOnDark}>
                View pricing plans
              </Link>
            </div>
          </div>
        </section>

        {/* 3 steps */}
        <section className="bg-parchment px-6 py-20 md:py-24">
          <div className="max-w-[980px] mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <p className="text-sm font-normal text-ink-muted mb-2">Simplicity first</p>
              <h2 className="text-3xl sm:text-4xl font-semibold text-ink">
                From idea to live app in three steps.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
              {steps.map(({ n, title, body }) => (
                <div key={n} className="bg-card border border-hairline rounded-lg p-6">
                  <span className="text-sm font-normal text-ink-muted block mb-4">{n}</span>
                  <h3 className="text-lg font-semibold text-ink mb-2">{title}</h3>
                  <p className="text-sm text-ink-soft leading-relaxed">{body}</p>
                </div>
              ))}
            </div>

            <div className="text-center">
              <Link href="/how-it-works" className="text-sm text-action hover:underline">
                Read the full technical step-by-step guide &rarr;
              </Link>
            </div>
          </div>
        </section>

        {/* Pricing plans */}
        <section className="bg-canvas px-6 py-20 md:py-24">
          <div className="max-w-[1020px] mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <p className="text-sm font-normal text-ink-muted mb-2">Commercial pricing</p>
              <h2 className="text-3xl sm:text-4xl font-semibold text-ink mb-3">
                Simple, transparent BYOK pricing.
              </h2>
              <p className="text-base text-ink-muted tracking-[-0.022em]">
                Zero token markups. You pay your AI provider directly. We charge only for the workspace, memory, execution, and specialist skills.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
              {plans.map(plan => {
                const dark = plan.featured;
                return (
                  <div
                    key={plan.key}
                    className={`relative rounded-lg p-8 flex flex-col justify-between ${
                      dark
                        ? 'bg-tile-dark text-on-tile md:-translate-y-2'
                        : 'bg-card border border-hairline text-ink'
                    }`}
                  >
                    {plan.popular && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-normal bg-action text-on-action whitespace-nowrap">
                        Most popular
                      </div>
                    )}

                    <div>
                      <h3 className="text-xl font-semibold mb-1">{plan.name}</h3>
                      <p className={`text-sm mb-4 ${dark ? 'text-on-tile-muted' : 'text-ink-muted'}`}>{plan.desc}</p>
                      <div className="flex items-baseline gap-1 mb-6">
                        <span className="text-5xl font-semibold">{plan.price}</span>
                        <span className={`text-sm ${dark ? 'text-on-tile-muted' : 'text-ink-muted'}`}>/month</span>
                      </div>

                      <ul className={`space-y-3 text-sm mb-8 ${dark ? 'text-on-tile' : 'text-ink-soft'}`}>
                        {plan.features.map(f => (
                          <li key={f} className="flex items-center gap-2">
                            <Check className={dark ? 'text-sky' : 'text-action'} />
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      href={plan.cta.href}
                      className={`w-full ${plan.cta.variant === 'primary' ? btnPrimary : dark ? btnGhostOnDark : btnGhost}`}
                    >
                      {plan.cta.label}
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Capability tabs */}
        <section className="bg-parchment px-6 py-20 md:py-24">
          <div className="max-w-[980px] mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <p className="text-sm font-normal text-ink-muted mb-2">Built for trailblazers</p>
              <h2 className="text-3xl sm:text-4xl font-semibold text-ink">
                Everything you need to create software on the go.
              </h2>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap justify-center gap-2 sm:gap-3 mb-8 overflow-x-auto max-w-full">
              {(['build', 'byok', 'memory', 'deploy'] as const).map(id => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    onClick={() => setActiveTab(id)}
                    className={`text-sm whitespace-nowrap px-4 py-2 rounded-full transition-colors ${
                      active
                        ? 'bg-ink text-canvas'
                        : 'bg-transparent text-ink-muted hover:text-ink hover:bg-card'
                    }`}
                  >
                    {tabContent[id].label}
                  </button>
                );
              })}
            </div>

            <div className="bg-card border border-hairline rounded-lg p-8 text-base leading-relaxed min-h-[130px]">
              <h3 className="text-xl font-semibold text-ink mb-2">{tabContent[activeTab].title}</h3>
              <p className="text-ink-soft">{tabContent[activeTab].body}</p>
            </div>
          </div>
        </section>

        {/* FAQ summary */}
        <section className="bg-canvas px-6 py-20 md:py-24">
          <div className="max-w-[980px] mx-auto">
            <div className="flex items-center justify-between mb-10">
              <h2 className="text-3xl sm:text-4xl font-semibold text-ink">Beginner FAQ</h2>
              <Link href="/faq" className="text-sm text-action hover:underline">
                View all FAQs &rarr;
              </Link>
            </div>

            <div className="divide-y divide-hairline text-sm">
              {faqs.map(({ q, a }) => (
                <div key={q} className="py-7">
                  <h3 className="font-semibold text-ink text-base mb-2">{q}</h3>
                  <p className="text-ink-soft leading-relaxed">{a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Dark closing tile: wordmark + footer */}
      <div className="bg-tile-black text-on-tile">
        <div
          aria-hidden="true"
          className="w-full overflow-hidden py-10 select-none pointer-events-none text-center font-semibold tracking-[-0.005em] text-[13vw] leading-none text-tile-dark-2 whitespace-nowrap"
        >
          GOCODAR.AI
        </div>

        <footer className="max-w-[980px] mx-auto px-6 py-10 text-xs text-on-tile-muted flex flex-col sm:flex-row justify-between items-center gap-3">
          <div>GoCodar &mdash; The Mobile AI Software Studio</div>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-on-tile transition">Terms of Service</Link>
            <Link href="/privacy" className="hover:text-on-tile transition">Privacy Policy</Link>
            <span>Copyright &copy; 2026 GoCodar Inc.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
