'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useTheme, ThemePreset } from '@/lib/theme/context';

interface HeaderProps {
  currentWorkspace?: string;
}

export function Header({ currentWorkspace = 'workspace-main' }: HeaderProps) {
  const { theme, mode, setTheme, setMode } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const themes: ThemePreset[] = ['EMBER', 'FOREST', 'TEAL', 'OCEAN'];

  const themeColors: Record<ThemePreset, string> = {
    EMBER: '#ff6b00',
    FOREST: '#30d158',
    TEAL: '#64d2ff',
    OCEAN: '#2997ff',
  };

  return (
    <header className="h-14 bg-black/80 backdrop-blur-xl border-b border-white/10 flex items-center justify-between px-4 sticky top-0 z-50">
      {/* Left: Logo + Workspace */}
      <div className="flex items-center gap-3 min-w-0">
        <Link href="/" className="flex items-center gap-1.5 shrink-0">
          <span className="font-semibold text-base tracking-tight text-white">GoCodar</span>
        </Link>
        <span className="text-white/20 text-sm hidden sm:block">›</span>
        <span className="text-[#86868b] text-sm font-medium truncate hidden sm:block max-w-[120px]">
          {currentWorkspace}
        </span>
      </div>

      {/* Right: Theme + Mode + Menu */}
      <div className="flex items-center gap-2">
        {/* Theme swatches — hidden on very small screens */}
        <div className="hidden sm:flex items-center gap-1 bg-[#1d1d1f] p-1 rounded-full border border-white/10">
          {themes.map((t) => (
            <button
              key={t}
              onClick={() => setTheme(t)}
              title={t}
              className={`w-5 h-5 rounded-full transition-all ring-offset-black ${
                theme === t ? 'ring-2 ring-offset-1 scale-110' : 'opacity-60 hover:opacity-100'
              }`}
              style={{ backgroundColor: themeColors[t] }}
            />
          ))}
        </div>

        {/* Dark/Light toggle */}
        <button
          onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
          className="w-9 h-9 flex items-center justify-center rounded-full bg-[#1d1d1f] border border-white/10 text-sm hover:bg-white/10 transition-colors"
          title="Toggle theme mode"
        >
          {mode === 'dark' ? '🌙' : '☀️'}
        </button>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMenuOpen((o) => !o)}
          className="sm:hidden w-9 h-9 flex flex-col items-center justify-center gap-[5px] rounded-full bg-[#1d1d1f] border border-white/10"
          aria-label="Toggle menu"
        >
          <span className={`block w-4 h-px bg-white transition-all ${menuOpen ? 'rotate-45 translate-y-[6px]' : ''}`} />
          <span className={`block w-4 h-px bg-white transition-all ${menuOpen ? 'opacity-0' : ''}`} />
          <span className={`block w-4 h-px bg-white transition-all ${menuOpen ? '-rotate-45 -translate-y-[6px]' : ''}`} />
        </button>
      </div>

      {/* Mobile dropdown menu */}
      {menuOpen && (
        <div className="absolute top-14 right-0 left-0 bg-black/95 backdrop-blur-xl border-b border-white/10 px-4 py-4 sm:hidden z-50">
          <div className="text-xs text-[#86868b] mb-3 font-medium uppercase tracking-widest">Theme</div>
          <div className="flex gap-3 mb-4">
            {themes.map((t) => (
              <button
                key={t}
                onClick={() => { setTheme(t); setMenuOpen(false); }}
                className={`flex flex-col items-center gap-1 text-[10px] font-medium transition-all ${
                  theme === t ? 'text-white' : 'text-[#86868b]'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-full border-2 ${theme === t ? 'border-white scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: themeColors[t] }}
                />
                {t}
              </button>
            ))}
          </div>
          <div className="text-xs text-[#86868b] mb-2 font-medium uppercase tracking-widest">Workspace</div>
          <p className="text-sm text-white font-medium">{currentWorkspace}</p>
        </div>
      )}
    </header>
  );
}
