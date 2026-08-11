import React from 'react';
import Link from 'next/link';

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] pt-28 pb-20 px-6 max-w-[980px] mx-auto bg-grid-texture animate-fade-in-up">
      <Link href="/" className="text-xs text-[#2997ff] hover:underline mb-6 inline-block font-medium">
        ← Back to Overview
      </Link>

      <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white mb-6">
        How GoCodar Works
      </h1>

      <p className="text-lg text-[#86868b] leading-relaxed mb-10 text-pretty">
        Understanding the core execution pipeline: how GoCodar transforms simple natural language requests into production code with automated build-fix verification.
      </p>

      <div className="space-y-12">
        <div className="bg-[#161617] border border-white/10 p-8 rounded-2xl">
          <span className="text-[#2997ff] font-mono text-sm font-bold block mb-2">STEP 1</span>
          <h2 className="text-2xl font-semibold text-white mb-3">Understand & Route Specialists</h2>
          <p className="text-sm text-[#86868b] leading-relaxed">
            Your request is analyzed by the Specialist Skill Router, dynamically attaching tailored prompts for Product Manager, Full-Stack Developer, UI/UX Specialist, or QA Debugger.
          </p>
        </div>

        <div className="bg-[#161617] border border-white/10 p-8 rounded-2xl">
          <span className="text-[#2997ff] font-mono text-sm font-bold block mb-2">STEP 2</span>
          <h2 className="text-2xl font-semibold text-white mb-3">Sandboxed Build & Auto-Fix Loop</h2>
          <p className="text-sm text-[#86868b] leading-relaxed">
            The code is executed in an isolated runner environment. If any build, lint, or test failure occurs, the agent catches logs, pinpoints the root cause, and retries automatically up to 10 iterations.
          </p>
        </div>

        <div className="bg-[#161617] border border-white/10 p-8 rounded-2xl">
          <span className="text-[#2997ff] font-mono text-sm font-bold block mb-2">STEP 3</span>
          <h2 className="text-2xl font-semibold text-white mb-3">Secret Scan & Git Approval</h2>
          <p className="text-sm text-[#86868b] leading-relaxed">
            Before any commit or push occurs, the 15+ regex rule secret scanner checks for private credentials. Pushing to GitHub or deploying live is gated by explicit user approval.
          </p>
        </div>
      </div>
    </div>
  );
}
