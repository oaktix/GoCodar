'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTheme, ThemePreset } from '@/lib/theme/context';
import { useAuth } from '@/lib/auth/auth-context';

interface HeaderProps {
  currentWorkspace?: string;
}

export function Header({ currentWorkspace = 'default-workspace' }: HeaderProps) {
  const { theme, mode, resolvedMode, setTheme, setMode } = useTheme();
  const { user, openAuthModal } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isGitHubOpen, setIsGitHubOpen] = useState(false);

  const themes: ThemePreset[] = ['TEAL', 'EMBER', 'FOREST', 'OCEAN'];
  const themeColors: Record<ThemePreset, string> = {
    TEAL: '#06b6d4',
    EMBER: '#f59e0b',
    FOREST: '#10b981',
    OCEAN: '#3b82f6',
  };

  const navLinks = [
    { label: 'Workspace', href: '/app' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Features', href: '/features' },
    { label: 'Overview', href: '/overview' },
    { label: 'FAQ', href: '/faq' },
    { label: 'Diagnostics', href: '/app/admin/diagnostics' },
  ];

  return (
    <header className="h-14 bg-[#1c1c1e]/80 backdrop-blur-xl border-b border-white/10 px-4 flex items-center justify-between text-white select-none z-30 font-sans">
      {/* Left: Brand Logo & Title */}
      <div className="flex items-center gap-3">
        <Link href="/" className="flex items-center gap-2 hover:opacity-90 transition">
          <img src="/icon-192.png" alt="GoCodar Logo" className="w-7 h-7 rounded-lg shadow-md" />
          <span className="font-bold text-base tracking-tight bg-gradient-to-r from-cyan-400 to-teal-400 bg-clip-text text-transparent">
            GoCodar
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1 ml-4 pl-4 border-l border-white/10 text-xs">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="px-3 py-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/5 transition font-medium"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      {/* Right Controls: Theme Swatches, Mode Toggle, Auth & Mobile Menu */}
      <div className="flex items-center gap-2">
        {/* Mobile & Web Theme Color Swatches */}
        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-full border border-white/10">
          {themes.map((t) => (
            <button
              key={t}
              onClick={() => setTheme(t)}
              onTouchEnd={(e) => {
                e.preventDefault();
                setTheme(t);
              }}
              title={t}
              className={`w-4 h-4 rounded-full transition-all touch-manipulation cursor-pointer ${
                theme === t ? 'ring-2 ring-cyan-400 scale-110' : 'opacity-60 hover:opacity-100'
              }`}
              style={{ backgroundColor: themeColors[t] }}
            />
          ))}
        </div>

        {/* System / Dark / Light Mode Switcher */}
        <button
          onClick={() => {
            const nextMode = mode === 'system' ? 'dark' : mode === 'dark' ? 'light' : 'system';
            setMode(nextMode);
          }}
          className="px-2.5 py-1 rounded-full bg-black/40 border border-white/10 text-[11px] font-semibold text-white/80 hover:text-white transition flex items-center gap-1"
          title={`Current mode: ${mode} (Resolved: ${resolvedMode})`}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
          <span className="capitalize">{mode}</span>
        </button>

        {/* GitHub Connected Badge */}
        <button
          onClick={() => setIsGitHubOpen(!isGitHubOpen)}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-medium text-white/80 hover:bg-white/10 transition"
        >
          <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
          </svg>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span>oaktix/GoCodar</span>
        </button>

        {/* User Auth Avatar / Sign In */}
        {user ? (
          <button
            onClick={openAuthModal}
            className="w-8 h-8 rounded-full border border-white/20 overflow-hidden hover:opacity-90 transition shadow-sm"
          >
            <img src={user.avatarUrl || '/icon-192.png'} alt={user.fullName} className="w-full h-full object-cover" />
          </button>
        ) : (
          <button
            onClick={openAuthModal}
            className="px-3 py-1.5 rounded-xl font-semibold bg-white text-black text-xs hover:bg-white/90 transition shadow-sm"
          >
            Sign In
          </button>
        )}

        {/* Mobile Navigation Menu Button */}
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="lg:hidden p-2 rounded-xl bg-white/5 border border-white/10 text-white/80 hover:text-white transition"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            {isMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Dropdown Navigation Menu */}
      {isMenuOpen && (
        <div className="absolute top-14 left-0 right-0 bg-[#1c1c1e] border-b border-white/10 p-4 space-y-2 lg:hidden shadow-2xl animate-slide-down">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setIsMenuOpen(false)}
              className="block px-4 py-2.5 rounded-xl text-sm font-medium text-white/80 hover:text-white hover:bg-white/5 transition"
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
