import React from 'react';
import Link from 'next/link';

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] pt-28 pb-20 px-6 max-w-[980px] mx-auto bg-grid-texture animate-fade-in-up">
      <Link href="/" className="text-xs text-[#2997ff] hover:underline mb-6 inline-block font-medium">
        ← Back to Overview
      </Link>

      <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white mb-6">
        Platform Features & Subsystems
      </h1>

      <p className="text-lg text-[#86868b] leading-relaxed mb-10 text-pretty">
        Explore the complete architectural subsystems built into GoCodar Version 1.0.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-[#161617] border border-white/10 p-6 rounded-2xl">
          <h2 className="text-xl font-semibold text-white mb-2">BYOK Vault & Encryption</h2>
          <p className="text-sm text-[#86868b] leading-relaxed">
            Encrypt your API keys for OpenRouter, OpenAI, Anthropic, or Gemini at rest using AES-256-GCM. Keys are never returned in client API responses.
          </p>
        </div>

        <div className="bg-[#161617] border border-white/10 p-6 rounded-2xl">
          <h2 className="text-xl font-semibold text-white mb-2">Repository Memory (.agent/)</h2>
          <p className="text-sm text-[#86868b] leading-relaxed">
            Six canonical Markdown files (`MEMORY.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `CONVENTIONS.md`, `TASKS.md`) persist long-term context across sessions.
          </p>
        </div>

        <div className="bg-[#161617] border border-white/10 p-6 rounded-2xl">
          <h2 className="text-xl font-semibold text-white mb-2">Vercel & Netlify Deployments</h2>
          <p className="text-sm text-[#86868b] leading-relaxed">
            Trigger production builds and test deployments directly from your phone. Includes single-click deployment status polling and alias rollback capabilities.
          </p>
        </div>

        <div className="bg-[#161617] border border-white/10 p-6 rounded-2xl">
          <h2 className="text-xl font-semibold text-white mb-2">4 Dynamic Design Themes</h2>
          <p className="text-sm text-[#86868b] leading-relaxed">
            Switch between `EMBER`, `FOREST`, `TEAL`, and `OCEAN` design themes across Light and Dark mode powered by strict CSS design tokens.
          </p>
        </div>
      </div>
    </div>
  );
}
