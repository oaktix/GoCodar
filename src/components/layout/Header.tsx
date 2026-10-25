'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { SideThemeWidget } from './SideThemeWidget';
import { ShimmerBadge } from '@/components/ui/ShimmerBadge';

interface HeaderProps {
  currentWorkspace?: string;
}

export function Header({ currentWorkspace = 'default-workspace' }: HeaderProps) {
  const { user, loginWithGitHub, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const navLinks = [
    { label: 'WORKSPACE', href: '/app' },
    { label: 'PRICING', href: '/pricing' },
    { label: 'FEATURES', href: '/features' },
    { label: 'OVERVIEW', href: '/overview' },
    { label: 'FAQ', href: '/faq' },
  ];

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsAccountOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <>
      <header className="h-14 bg-[#070724]/90 backdrop-blur-md border-b border-white/10 px-4 flex items-center justify-between text-white select-none z-30 font-sans relative">
        {/* Left: Brand Logo & Title with Together Gradient */}
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-95 transition group">
            <div className="relative w-7 h-7 rounded bg-gradient-to-br from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] p-[1px] shadow-md shadow-[#ef2cc1]/20">
              <img src="/icon-192.png" alt="GoCodar Logo" className="w-full h-full rounded object-cover" />
            </div>
            <span className="font-bold text-base tracking-tight bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] bg-clip-text text-transparent">
              GoCodar
            </span>
          </Link>

          {/* Desktop Navigation Links - Monospace Eyebrow Typography */}
          <nav className="hidden lg:flex items-center gap-1 ml-4 pl-4 border-l border-white/10 text-xs font-mono uppercase tracking-wider">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-3 py-1.5 rounded text-white/60 hover:text-white hover:bg-white/5 transition"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          {/* GitHub Status Badge (desktop) */}
          {user?.githubConnected && (
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded bg-[#010120] border border-white/10 text-[11px] font-mono uppercase tracking-wider text-[#c8f6f9]">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <span className="w-1.5 h-1.5 rounded-full bg-[#c8f6f9] animate-pulse" />
              <span>@{user.githubUsername}</span>
            </div>
          )}

          {/* Account Button */}
          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsAccountOpen(!isAccountOpen)}
                className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded bg-[#010120] border border-white/10 hover:border-white/20 transition"
              >
                <img
                  src={user.avatarUrl || '/icon-192.png'}
                  alt={user.fullName || 'Account'}
                  className="w-6 h-6 rounded object-cover border border-white/10"
                />
                <span className="text-xs font-mono font-medium text-white/80 hidden sm:block">
                  {user.fullName || user.githubUsername || 'Account'}
                </span>
                <svg
                  className={`w-3 h-3 text-white/50 transition-transform ${isAccountOpen ? 'rotate-180' : ''}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {/* Account Dropdown */}
              {isAccountOpen && (
                <div className="absolute right-0 top-11 w-64 bg-[#070724] border border-white/10 rounded shadow-2xl z-50 overflow-hidden">
                  <div className="p-3.5 border-b border-white/10 flex items-center gap-3">
                    <img
                      src={user.avatarUrl || '/icon-192.png'}
                      alt={user.fullName || 'Account'}
                      className="w-9 h-9 rounded border border-white/15"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate font-mono">{user.fullName || user.githubUsername}</p>
                      <p className="text-[10px] text-white/50 truncate font-mono">{user.email}</p>
                    </div>
                  </div>

                  <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between font-mono text-[10px]">
                    <span className="text-white/40 uppercase tracking-wider">TIER</span>
                    <span className="text-[#c8f6f9] font-bold uppercase tracking-wider">{user.planId}</span>
                  </div>

                  <div className="p-2 space-y-0.5 font-mono text-xs uppercase tracking-wider">
                    <Link
                      href="/account"
                      onClick={() => setIsAccountOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded text-[11px] text-white/80 hover:bg-white/5 hover:text-white transition"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      ACCOUNT SETTINGS
                    </Link>

                    <Link
                      href="/app"
                      onClick={() => setIsAccountOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded text-[11px] text-white/80 hover:bg-white/5 hover:text-white transition"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                      </svg>
                      DEVELOPER WORKSPACE
                    </Link>
                  </div>

                  <div className="p-2 border-t border-white/10">
                    <button
                      onClick={() => { logout(); setIsAccountOpen(false); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-[11px] font-mono uppercase tracking-wider text-rose-300 hover:bg-rose-500/10 transition text-left"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      SIGN OUT
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={loginWithGitHub}
              className="flex items-center gap-2 px-4 py-2 rounded bg-white text-black font-mono text-xs uppercase tracking-wider font-semibold hover:bg-white/90 active:scale-95 transition shadow-sm"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
              CONNECT GITHUB
            </button>
          )}

          {/* Mobile Navigation Toggle Button */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="lg:hidden p-2 rounded bg-white/5 border border-white/10 text-white hover:bg-white/10 transition"
            aria-label="Toggle Menu"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {isMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Dropdown Navigation Menu */}
        {isMenuOpen && (
          <div className="absolute top-14 left-0 right-0 bg-[#070724] border-b border-white/10 p-4 space-y-2 lg:hidden shadow-2xl z-50 font-mono text-xs uppercase tracking-wider">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center min-h-[44px] px-4 rounded text-white/80 hover:text-white hover:bg-white/5 transition"
              >
                {link.label}
              </Link>
            ))}
            {user && (
              <>
                <Link
                  href="/account"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-4 rounded text-white/80 hover:text-white hover:bg-white/5 transition"
                >
                  ACCOUNT SETTINGS
                </Link>
                <button
                  onClick={() => { logout(); setIsMenuOpen(false); }}
                  className="w-full flex items-center min-h-[44px] px-4 rounded text-rose-300 hover:bg-rose-500/10 transition text-left"
                >
                  SIGN OUT
                </button>
              </>
            )}
          </div>
        )}
      </header>

      {/* Floating Side Theme Selector Drawer */}
      <SideThemeWidget />
    </>
  );
}
