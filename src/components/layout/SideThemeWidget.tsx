'use client';

import React, { useState } from 'react';
import { useTheme, ThemePreset } from '@/lib/theme/context';

export function SideThemeWidget() {
  const { theme, mode, resolvedMode, setTheme, setMode } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  const themes: ThemePreset[] = ['OCEAN', 'EMBER', 'FOREST', 'TEAL'];
  const themeColors: Record<ThemePreset, string> = {
    OCEAN: '#2997ff',
    EMBER: '#f59e0b',
    FOREST: '#10b981',
    TEAL: '#06b6d4',
  };

  return (
    <div className="fixed top-1/2 right-0 -translate-y-1/2 z-40 flex items-center font-sans select-none">
      {/* Peeking Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="bg-[#1c1c1e] border-l border-t border-b border-white/20 text-white/80 hover:text-white p-2.5 rounded-l-2xl shadow-2xl backdrop-blur-xl transition hover:bg-white/10 flex items-center gap-1.5 cursor-pointer touch-manipulation"
        title="Theme & Appearance"
      >
        <svg className="w-5 h-5 text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
        </svg>
      </button>

      {/* Slide-out Theme Panel */}
      {isOpen && (
        <div className="mr-2 p-4 rounded-3xl bg-[#1c1c1e] border border-white/15 text-white shadow-2xl backdrop-blur-2xl space-y-4 w-60 animate-slide-left">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="text-xs font-bold text-white tracking-tight">Appearance</span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white/40 hover:text-white p-1 rounded-lg text-xs"
            >
              &times;
            </button>
          </div>

          {/* Theme Presets */}
          <div>
            <label className="block text-[11px] font-semibold text-white/60 uppercase tracking-wider mb-2">Accent Color</label>
            <div className="grid grid-cols-4 gap-2">
              {themes.map((t) => (
                <button
                  key={t}
                  onClick={() => setTheme(t)}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    setTheme(t);
                  }}
                  className={`h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer touch-manipulation border ${
                    theme === t ? 'border-white scale-105 shadow-md' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: themeColors[t] }}
                  title={t}
                >
                  {theme === t && (
                    <svg className="w-4 h-4 text-white drop-shadow" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Color Mode Switcher */}
          <div>
            <label className="block text-[11px] font-semibold text-white/60 uppercase tracking-wider mb-2">Display Mode</label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-black/50 border border-white/10 text-xs">
              {(['system', 'dark', 'light'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`py-1.5 rounded-xl font-semibold capitalize transition ${
                    mode === m ? 'bg-[#2997ff] text-white shadow' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-white/40 mt-1.5 text-center">Active: {resolvedMode} mode</p>
          </div>
        </div>
      )}
    </div>
  );
}
