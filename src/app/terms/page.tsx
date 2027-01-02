'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink font-sans pb-20 selection:bg-action selection:text-on-action">
      <div className="sticky top-0 z-30 frosted border-b border-hairline">
        <Header />
      </div>

      <main className="max-w-[740px] mx-auto px-6 pt-16 space-y-8">
        <div>
          <p className="text-sm text-ink-muted">Legal &amp; Compliance</p>
          <h1 className="text-4xl font-semibold text-ink tracking-tight mt-1 mb-3">Terms of Service</h1>
          <p className="text-sm text-ink-muted">Last updated: August 11, 2026</p>
        </div>

        <div className="space-y-8 text-[17px] leading-[1.47] text-ink">
          <section className="space-y-2">
            <h2 className="text-2xl font-semibold text-ink">1. Acceptance of Terms</h2>
            <p>
              By accessing or using GoCodar (&quot;Platform&quot;, &quot;Service&quot;), you agree to be bound by these Terms of Service. If you do not agree to these terms, you may not access or use the Service.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-2xl font-semibold text-ink">2. User Account &amp; Authentication</h2>
            <p>
              To use the AI development workspace, you must create an account and connect your GitHub credentials and AI provider API key. You are solely responsible for maintaining the confidentiality of your credentials.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-2xl font-semibold text-ink">3. Code Ownership &amp; Intellectual Property</h2>
            <p>
              You retain 100% full ownership of all source code, software, repositories, and intellectual property generated or edited using GoCodar. We claim no ownership over your code or your AI provider data outputs.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-2xl font-semibold text-ink">4. BYOK &amp; Third-Party AI API Fees</h2>
            <p>
              GoCodar provides agent runtime orchestration. You are responsible for all charges incurred directly with your chosen AI model providers (OpenRouter, OpenAI, Anthropic, Google Gemini).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-2xl font-semibold text-ink">5. Subscriptions &amp; Cancellation</h2>
            <p>
              GoCodar offers Free, Builder ($12/mo), and Pro ($25/mo) subscription tiers. You may upgrade, downgrade, or cancel your subscription at any time via your Account Settings.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-2xl font-semibold text-ink">6. Contact</h2>
            <p>
              For legal inquiries regarding these terms, please contact us at{' '}
              <a href="mailto:support@gocodar.vercel.app" className="text-action hover:underline">
                support@gocodar.vercel.app
              </a>.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
