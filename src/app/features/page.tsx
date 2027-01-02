import React from 'react';
import Link from 'next/link';

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink font-sans animate-fade-in-up">
      <section className="bg-canvas pt-28 pb-20 md:pb-24 px-6">
        <div className="max-w-[980px] mx-auto">
          <Link href="/" className="text-sm text-action hover:underline mb-6 inline-block font-normal">
            ← Back to Overview
          </Link>

          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-ink mb-6">
            Platform Features & Subsystems
          </h1>

          <p className="text-lg text-ink-soft leading-relaxed text-pretty">
            Explore the complete architectural subsystems built into GoCodar Version 1.0.
          </p>
        </div>
      </section>

      <section className="bg-parchment py-20 md:py-24 px-6">
        <div className="max-w-[980px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-card border border-hairline p-6 rounded-lg">
              <h2 className="text-xl font-semibold text-ink mb-2">BYOK Vault & Encryption</h2>
              <p className="text-sm text-ink-soft leading-relaxed">
                Encrypt your API keys for OpenRouter, OpenAI, Anthropic, or Gemini at rest using AES-256-GCM. Keys are never returned in client API responses.
              </p>
            </div>

            <div className="bg-card border border-hairline p-6 rounded-lg">
              <h2 className="text-xl font-semibold text-ink mb-2">Repository Memory (.agent/)</h2>
              <p className="text-sm text-ink-soft leading-relaxed">
                Six canonical Markdown files (`MEMORY.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `CONVENTIONS.md`, `TASKS.md`) persist long-term context across sessions.
              </p>
            </div>

            <div className="bg-card border border-hairline p-6 rounded-lg">
              <h2 className="text-xl font-semibold text-ink mb-2">Vercel & Netlify Deployments</h2>
              <p className="text-sm text-ink-soft leading-relaxed">
                Trigger production builds and test deployments directly from your phone. Includes single-click deployment status polling and alias rollback capabilities.
              </p>
            </div>

            <div className="bg-card border border-hairline p-6 rounded-lg">
              <h2 className="text-xl font-semibold text-ink mb-2">Light & Dark Modes</h2>
              <p className="text-sm text-ink-soft leading-relaxed">
                One Apple-style palette with light and dark modes, built on strict CSS design tokens.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
