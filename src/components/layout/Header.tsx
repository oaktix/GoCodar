'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth/auth-context';
import { SideThemeWidget } from './SideThemeWidget';

interface HeaderProps {
  currentWorkspace?: string;
}

export function Header({ currentWorkspace = 'default-workspace' }: HeaderProps) {
  const { user, loginWithGitHub, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const navLinks = [
    { label: 'Workspace', href: '/app' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Features', href: '/features' },
    { label: 'Overview', href: '/overview' },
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
      <header className="h-14 bg-[#121215] border-b border-white/10 px-4 flex items-center justify-between text-white select-none z-30 font-sans relative">
        {/* Left: Brand Logo & Title */}
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 hover:opacity-90 transition">
            <img src="/icon-192.png" alt="GoCodar Logo" className="w-7 h-7 rounded-lg shadow-md" />
            <span className="font-extrabold text-base tracking-tight text-[#2997ff]">
              GoCodar
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1 ml-4 pl-4 border-l border-white/10 text-xs">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-3.5 py-2 rounded-xl text-white/70 hover:text-white hover:bg-white/5 transition font-medium"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-3">
          {/* GitHub Status Badge (desktop) */}
          {user?.githubConnected && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-400">
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>@{user.githubUsername}</span>
            </div>
          )}

          {/* Account Button — Connect GitHub when logged out, avatar dropdown when logged in */}
          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsAccountOpen(!isAccountOpen)}
                className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 transition"
              >
                <img
                  src={user.avatarUrl || '/icon-192.png'}
                  alt={user.fullName || 'Account'}
                  className="w-7 h-7 rounded-full object-cover border border-white/20"
                />
                <span className="text-xs font-semibold text-white/80 hidden sm:block">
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
                <div className="absolute right-0 top-11 w-64 bg-[#1c1c1e] border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden animate-fade-in">
                  {/* Profile Header in dropdown */}
                  <div className="p-4 border-b border-white/10 flex items-center gap-3">
                    <img
                      src={user.avatarUrl || '/icon-192.png'}
                      alt={user.fullName || 'Account'}
                      className="w-10 h-10 rounded-full border border-white/15"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{user.fullName || user.githubUsername}</p>
                      <p className="text-[11px] text-white/50 truncate">{user.email}</p>
                    </div>
                  </div>

                  {/* Plan badge */}
                  <div className="px-4 py-2.5 border-b border-white/10">
                    <span className="text-[10px] uppercase tracking-widest text-white/40 font-semibold">Plan</span>
                    <p className="text-xs font-bold text-[#2997ff] mt-0.5 capitalize">{user.planId}</p>
                  </div>

                  {/* Menu items */}
                  <div className="p-2 space-y-0.5">
                    <Link
                      href="/account"
                      onClick={() => setIsAccountOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs text-white/80 hover:bg-white/5 hover:text-white transition"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      Account & Profile
                    </Link>

                    <Link
                      href="/account#subscription"
                      onClick={() => setIsAccountOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs text-white/80 hover:bg-white/5 hover:text-white transition"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                      Subscription & Billing
                    </Link>

                    <Link
                      href="/app"
                      onClick={() => setIsAccountOpen(false)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs text-white/80 hover:bg-white/5 hover:text-white transition"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                      </svg>
                      Open Workspace
                    </Link>
                  </div>

                  {/* Sign Out */}
                  <div className="p-2 border-t border-white/10">
                    <button
                      onClick={() => { logout(); setIsAccountOpen(false); }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs text-rose-400 hover:bg-rose-500/10 transition"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={loginWithGitHub}
              className="flex items-center gap-2 px-4 py-2 rounded-full font-bold bg-white text-black text-xs hover:bg-white/90 active:scale-95 transition shadow-md"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
              Connect GitHub
            </button>
          )}

          {/* Mobile Navigation Toggle Button */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="lg:hidden p-2 rounded-xl bg-white/10 border border-white/15 text-white hover:bg-white/20 transition active:scale-95 touch-manipulation"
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
          <div className="absolute top-14 left-0 right-0 bg-[#121215] border-b border-white/15 p-4 space-y-2 lg:hidden shadow-2xl z-50">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center min-h-[44px] px-4 rounded-xl text-base font-semibold text-white/90 hover:text-white hover:bg-white/10 transition active:bg-white/20"
              >
                {link.label}
              </Link>
            ))}
            {user && (
              <>
                <Link
                  href="/account"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center min-h-[44px] px-4 rounded-xl text-base font-semibold text-white/90 hover:text-white hover:bg-white/10 transition"
                >
                  Account Settings
                </Link>
                <button
                  onClick={() => { logout(); setIsMenuOpen(false); }}
                  className="w-full flex items-center min-h-[44px] px-4 rounded-xl text-base font-semibold text-rose-400 hover:bg-rose-500/10 transition text-left"
                >
                  Sign Out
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
