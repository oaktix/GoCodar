'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] font-sans pb-20 selection:bg-white selection:text-black">
      <Header />

      <main className="max-w-4xl mx-auto px-6 pt-16 space-y-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2997ff]">Legal & Privacy</span>
          <h1 className="text-4xl font-extrabold text-white tracking-tight mt-1 mb-3">Privacy Policy</h1>
          <p className="text-xs text-white/50">Last updated: August 11, 2026</p>
        </div>

        <div className="p-8 rounded-3xl bg-[#121215] border border-white/10 space-y-6 text-sm text-white/80 leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">1. Introduction</h2>
            <p>
              Welcome to GoCodar (&quot;Company&quot;, &quot;we&quot;, &quot;our&quot;, &quot;us&quot;). We respect your privacy and are committed to protecting your personal data and developer credentials. This Privacy Policy explains how we collect, use, and safeguard your information when you use our website, mobile application, and AI development workspace.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">2. BYOK Security & Encryption Guarantee</h2>
            <p>
              GoCodar operates under a strict Bring Your Own Key (BYOK) architecture. Your AI API keys (OpenRouter, OpenAI, Anthropic, Google Gemini) and custom Supabase credentials are encrypted at rest using industry-standard <strong>AES-256-GCM encryption</strong>.
            </p>
            <p className="text-white/60 text-xs">
              &bull; API keys are decrypted in memory only during active execution requests.<br />
              &bull; Keys are never stored in plain text, logged, or shared with third parties.<br />
              &bull; We never charge token markups or intercept AI provider responses.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">3. Information We Collect</h2>
            <p>
              We collect minimal information necessary to deliver our services:
            </p>
            <ul className="list-disc list-inside space-y-1 text-white/70 text-xs">
              <li><strong>Account Credentials:</strong> Email address, full name, and authentication tokens via Supabase Auth or GitHub OAuth.</li>
              <li><strong>GitHub Integration:</strong> Repository metadata, branch references, commit hashes, and OAuth authorization tokens required to perform code operations on your behalf.</li>
              <li><strong>Usage Analytics:</strong> Anonymized workspace activity counters to enforce subscription tier quotas.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">4. Code Storage & Sandbox Execution</h2>
            <p>
              Your source code is owned entirely by you. Code execution occurs inside isolated, ephemeral sandbox containers. Ephemeral workspace assets stored temporarily in Cloudinary are automatically purged after processing.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">5. Account Deletion & Data Retention</h2>
            <p>
              You may delete your GoCodar account at any time via your Account Settings. Upon account deletion, all encrypted credentials, user profile records, and saved workspace configurations are permanently deleted from our servers within 24 hours.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">6. Contact Us</h2>
            <p>
              If you have any questions about this Privacy Policy, please contact our privacy team at{' '}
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
