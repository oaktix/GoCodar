import React from 'react';
import Link from 'next/link';

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink font-sans animate-fade-in-up">
      <section className="bg-canvas pt-28 pb-20 md:pb-24 px-6">
        <div className="max-w-[980px] mx-auto">
          <Link href="/" className="text-sm text-action hover:underline mb-6 inline-block font-normal">
            ← Back to Overview
          </Link>

          <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-ink mb-6">
            How GoCodar Works
          </h1>

          <p className="text-lg text-ink-soft leading-relaxed text-pretty">
            Understanding the core execution pipeline: how GoCodar transforms simple natural language requests into production code with automated build-fix verification.
          </p>
        </div>
      </section>

      <section className="bg-parchment py-20 md:py-24 px-6">
        <div className="max-w-[980px] mx-auto space-y-8">
          <div className="bg-card border border-hairline p-6 md:p-8 rounded-lg">
            <span className="text-sm font-normal text-ink-muted block mb-2">Step 1</span>
            <h2 className="text-2xl font-semibold text-ink mb-3">Understand & Route Specialists</h2>
            <p className="text-sm text-ink-soft leading-relaxed">
              Your request is analyzed by the Specialist Skill Router, dynamically attaching tailored prompts for Product Manager, Full-Stack Developer, UI/UX Specialist, or QA Debugger.
            </p>
          </div>

          <div className="bg-card border border-hairline p-6 md:p-8 rounded-lg">
            <span className="text-sm font-normal text-ink-muted block mb-2">Step 2</span>
            <h2 className="text-2xl font-semibold text-ink mb-3">Sandboxed Build & Auto-Fix Loop</h2>
            <p className="text-sm text-ink-soft leading-relaxed">
              The code is executed in an isolated runner environment. If any build, lint, or test failure occurs, the agent catches logs, pinpoints the root cause, and retries automatically up to 10 iterations.
            </p>
          </div>

          <div className="bg-card border border-hairline p-6 md:p-8 rounded-lg">
            <span className="text-sm font-normal text-ink-muted block mb-2">Step 3</span>
            <h2 className="text-2xl font-semibold text-ink mb-3">Secret Scan & Git Approval</h2>
            <p className="text-sm text-ink-soft leading-relaxed">
              Before any commit or push occurs, the 15+ regex rule secret scanner checks for private credentials. Pushing to GitHub or deploying live is gated by explicit user approval.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
