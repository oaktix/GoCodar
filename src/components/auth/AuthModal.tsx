'use client';

import React from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export function AuthModal() {
  const { isAuthModalOpen, closeAuthModal, loginWithGitHub } = useAuth();

  if (!isAuthModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md p-8 rounded-3xl bg-[#121215] border border-white/15 shadow-2xl text-white font-sans">
        
        {/* Close Button */}
        <button
          onClick={closeAuthModal}
          className="absolute top-5 right-5 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Brand Icon Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <img src="/icon-192.png" alt="GoCodar Logo" className="w-14 h-14 rounded-2xl mb-4 shadow-xl" />
          <h2 className="text-2xl font-bold tracking-tight">
            Sign in to GoCodar
          </h2>
          <p className="text-xs text-white/60 mt-1.5 max-w-xs">
            Your GitHub account is your identity. Connect your GitHub account to continue.
          </p>
        </div>

        {/* GitHub OAuth Button */}
        <button
          onClick={loginWithGitHub}
          className="w-full py-4 px-6 rounded-2xl font-bold bg-white text-black hover:bg-white/90 active:scale-[0.98] transition flex items-center justify-center gap-3 text-base shadow-xl"
        >
          <svg className="w-6 h-6 fill-current text-black" viewBox="0 0 24 24">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
          </svg>
          Connect with GitHub
        </button>

        <p className="mt-6 text-center text-[11px] text-white/40 leading-relaxed">
          By connecting, you agree to GoCodar's terms of service. Account identity is verified via GitHub OAuth.
        </p>
      </div>
    </div>
  );
}

