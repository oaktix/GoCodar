'use client';

import React from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export function AuthModal() {
  const { isAuthModalOpen, closeAuthModal, loginWithGitHub } = useAuth();

  if (!isAuthModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 animate-fade-in">
      <div className="relative w-full max-w-md p-8 rounded-lg bg-card border border-hairline text-ink font-sans">
        
        {/* Close Button */}
        <button
          onClick={closeAuthModal}
          className="absolute top-5 right-5 p-2 rounded-full bg-parchment text-ink hover:text-action transition"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Brand Icon Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <img src="/icon-192.png" alt="GoCodar Logo" className="w-14 h-14 rounded-sm mb-4" />
          <h2 className="text-2xl font-semibold text-ink">
            Sign in to GoCodar
          </h2>
          <p className="text-xs text-ink-muted mt-1.5 max-w-xs">
            Your GitHub account is your identity. Connect your GitHub account to continue.
          </p>
        </div>

        {/* GitHub OAuth Button */}
        <button
          onClick={loginWithGitHub}
          className="w-full inline-flex items-center justify-center gap-3 rounded-full bg-action hover:bg-action-focus text-on-action px-[22px] py-[11px] font-normal active:scale-[0.98] transition text-base"
        >
          <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
          </svg>
          Connect with GitHub
        </button>

        <p className="mt-6 text-center text-xs text-ink-muted">
          By connecting, you agree to GoCodar&apos;s terms of service. Account identity is verified via GitHub OAuth.
        </p>
      </div>
    </div>
  );
}
