'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] font-sans pb-20 selection:bg-white selection:text-black">
      <Header />

      <main className="max-w-4xl mx-auto px-6 pt-16 space-y-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2997ff]">Legal & Compliance</span>
          <h1 className="text-4xl font-extrabold text-white tracking-tight mt-1 mb-3">Terms of Service</h1>
          <p className="text-xs text-white/50">Last updated: August 11, 2026</p>
        </div>

        <div className="p-8 rounded-3xl bg-[#121215] border border-white/10 space-y-6 text-sm text-white/80 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">1. Acceptance of Terms</h2>
            <p>
              By accessing or using GoCodar (&quot;Platform&quot;, &quot;Service&quot;), you agree to be bound by these Terms of Service. If you do not agree to these terms, you may not access or use the Service.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">2. User Account & Authentication</h2>
            <p>
              To use the AI development workspace, you must create an account and connect your GitHub credentials and AI provider API key. You are solely responsible for maintaining the confidentiality of your credentials.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">3. Code Ownership & Intellectual Property</h2>
            <p>
              You retain 100% full ownership of all source code, software, repositories, and intellectual property generated or edited using GoCodar. We claim no ownership over your code or your AI provider data outputs.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">4. BYOK & Third-Party AI API Fees</h2>
            <p>
              GoCodar provides agent runtime orchestration. You are responsible for all charges incurred directly with your chosen AI model providers (OpenRouter, OpenAI, Anthropic, Google Gemini).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">5. Subscriptions & Cancellation</h2>
            <p>
              GoCodar offers Free, Builder ($12/mo), and Pro ($25/mo) subscription tiers. You may upgrade, downgrade, or cancel your subscription at any time via your Account Settings.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">6. Contact</h2>
            <p>
              For legal inquiries regarding these terms, please contact us at{' '}
              <a href="mailto:support@gocodar.vercel.app" className="text-[#2997ff] hover:underline">
                support@gocodar.vercel.app
              </a>.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
