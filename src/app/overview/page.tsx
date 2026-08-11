'use client';

import React from 'react';
import Link from 'next/link';
import { FloatingFigures } from '@/components/landing/FloatingFigures';

export default function OverviewPage() {
  return (
    <div className="min-h-screen bg-black text-[#f5f5f7] relative overflow-x-hidden">
      <FloatingFigures theme="overview" />

      <div className="relative z-10 pt-28 pb-20 px-6 max-w-[980px] mx-auto bg-grid-texture animate-fade-in-up">
        <Link href="/" className="text-xs text-[#2997ff] hover:underline mb-6 inline-block font-medium">
          ← Back to Home
        </Link>

        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white mb-6">
          Product Vision & Platform Architecture
        </h1>

        <p className="text-lg text-[#86868b] leading-relaxed mb-10 text-pretty">
          GoCodar is a mobile-first progressive web application (PWA) and desktop workspace runtime built to make software engineering accessible anywhere, with zero software configuration needed.
        </p>

        <div className="space-y-8 divide-y divide-white/10 text-sm">
          <div className="pt-6">
            <h2 className="text-xl font-semibold text-white mb-2">Build New Apps from Scratch</h2>
            <p className="text-[#86868b] leading-relaxed">
              Simply describe the app you want to build in plain text. GoCodar initializes a workspace, connects to your GitHub account, writes full-stack code, configures styling, and sets up database infrastructure — no terminal, no local installs, no setup at all.
            </p>
          </div>

          <div className="pt-6">
            <h2 className="text-xl font-semibold text-white mb-2">Edit & Expand Existing Projects</h2>
            <p className="text-[#86868b] leading-relaxed">
              Connect any existing GitHub repository. GoCodar inspects your project directory, parses repository memory (`.agent/`), understands existing patterns, and helps you add features or fix bugs on the go — from any device.
            </p>
          </div>

          <div className="pt-6">
            <h2 className="text-xl font-semibold text-white mb-2">Multi-Agent Specialist System</h2>
            <p className="text-[#86868b] leading-relaxed">
              Your requests are handled by a coordinated team of AI specialists: a Product Manager agent that refines requirements, a Full-Stack Developer that writes code, a UI/UX Specialist that applies design, and a QA Debugger that catches every error automatically.
            </p>
          </div>

          <div className="pt-6">
            <h2 className="text-xl font-semibold text-white mb-2">Mobile PWA Shell</h2>
            <p className="text-[#86868b] leading-relaxed">
              Designed for mobile devices with single-pane view navigation, 44px touch targets, bottom bar tab navigation, and lightweight asset footprints. Add GoCodar to your Home Screen for a native app feel.
            </p>
          </div>

          <div className="pt-6">
            <h2 className="text-xl font-semibold text-white mb-2">Your Code, Your Repository</h2>
            <p className="text-[#86868b] leading-relaxed">
              Everything GoCodar creates belongs to you. Code is committed directly to your personal GitHub repository. You own every file, every commit, every deployment — GoCodar is just your software-building engine.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
