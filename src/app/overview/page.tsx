'use client';

import React from 'react';
import Link from 'next/link';

export default function OverviewPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink overflow-x-hidden">
      <div className="pt-28 md:pt-32 pb-20 md:pb-24 px-6 max-w-[980px] mx-auto animate-fade-in-up">
        <Link href="/" className="text-sm text-action hover:underline mb-6 inline-block">
          ← Back to Home
        </Link>

        <h1 className="text-4xl sm:text-5xl font-semibold text-ink mb-6">
          Product Vision & Platform Architecture
        </h1>

        <p className="text-lg text-ink-muted leading-relaxed mb-10 text-pretty">
          GoCodar is a mobile-first progressive web application (PWA) and desktop workspace runtime built to make software engineering accessible anywhere, with zero software configuration needed.
        </p>

        <div className="divide-y divide-hairline text-sm">
          <div className="py-8">
            <h2 className="text-xl font-semibold text-ink mb-2">Build New Apps from Scratch</h2>
            <p className="text-ink-soft leading-relaxed">
              Simply describe the app you want to build in plain text. GoCodar initializes a workspace, connects to your GitHub account, writes full-stack code, configures styling, and sets up database infrastructure — no terminal, no local installs, no setup at all.
            </p>
          </div>

          <div className="py-8">
            <h2 className="text-xl font-semibold text-ink mb-2">Edit & Expand Existing Projects</h2>
            <p className="text-ink-soft leading-relaxed">
              Connect any existing GitHub repository. GoCodar inspects your project directory, parses repository memory (`.agent/`), understands existing patterns, and helps you add features or fix bugs on the go — from any device.
            </p>
          </div>

          <div className="py-8">
            <h2 className="text-xl font-semibold text-ink mb-2">Multi-Agent Specialist System</h2>
            <p className="text-ink-soft leading-relaxed">
              Your requests are handled by a coordinated team of AI specialists: a Product Manager agent that refines requirements, a Full-Stack Developer that writes code, a UI/UX Specialist that applies design, and a QA Debugger that catches every error automatically.
            </p>
          </div>

          <div className="py-8">
            <h2 className="text-xl font-semibold text-ink mb-2">Mobile PWA Shell</h2>
            <p className="text-ink-soft leading-relaxed">
              Designed for mobile devices with single-pane view navigation, 44px touch targets, bottom bar tab navigation, and lightweight asset footprints. Add GoCodar to your Home Screen for a native app feel.
            </p>
          </div>

          <div className="py-8">
            <h2 className="text-xl font-semibold text-ink mb-2">Your Code, Your Repository</h2>
            <p className="text-ink-soft leading-relaxed">
              Everything GoCodar creates belongs to you. Code is committed directly to your personal GitHub repository. You own every file, every commit, every deployment — GoCodar is just your software-building engine.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
