'use client';

import React, { useState } from 'react';
import { useTheme } from '@/lib/theme/context';

export function SideThemeWidget() {
  const { mode, resolvedMode, setMode } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed top-1/2 right-0 -translate-y-1/2 z-40 flex items-center select-none">
      {/* Peeking Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="frosted border-l border-t border-b border-hairline text-ink-muted hover:text-ink p-2.5 rounded-l-lg flex items-center gap-1.5 cursor-pointer touch-manipulation"
        title="Appearance"
        aria-label="Appearance"
        aria-expanded={isOpen}
      >
        <svg className="w-5 h-5 text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
        </svg>
      </button>

      {/* Slide-out Appearance Panel */}
      {isOpen && (
        <div className="mr-2 p-4 rounded-lg bg-card border border-hairline text-ink space-y-4 w-60">
          <div className="flex items-center justify-between border-b border-hairline pb-2.5">
            <span className="text-sm font-semibold">Appearance</span>
            <button
              onClick={() => setIsOpen(false)}
              className="text-ink-muted hover:text-ink p-1 rounded-sm text-sm"
              aria-label="Close"
            >
              &times;
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-muted mb-2">Display mode</label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-parchment text-xs">
              {(['system', 'light', 'dark'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`py-1.5 rounded-sm font-normal capitalize transition ${
                    mode === m ? 'bg-card text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <p className="text-xs text-ink-muted mt-2 text-center">Showing {resolvedMode} mode</p>
          </div>
        </div>
      )}
    </div>
  );
}
