'use client';

import React from 'react';

/** Panels reachable from the mobile tab bar. `memory` and `settings` live behind "More". */
export type TabType = 'chat' | 'files' | 'memory' | 'git' | 'deploy' | 'settings';

/** Tab-bar entries. `more` is not a panel: it opens the More sheet. */
export type NavTab = 'chat' | 'files' | 'git' | 'deploy' | 'more';

interface BottomNavProps {
  activeTab: TabType;
  onTabChange: (tab: NavTab) => void;
}

const TABS: Array<{ id: NavTab; label: string; iconPath: string; panels: TabType[] }> = [
  {
    id: 'chat',
    label: 'Agent',
    iconPath: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
    panels: ['chat'],
  },
  {
    id: 'files',
    label: 'Code',
    iconPath: 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4',
    panels: ['files'],
  },
  {
    id: 'git',
    label: 'Changes',
    iconPath: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
    panels: ['git'],
  },
  {
    id: 'deploy',
    label: 'Deploy',
    iconPath: 'M13 10V3L4 14h7v7l9-11h-7z',
    panels: ['deploy'],
  },
  {
    id: 'more',
    label: 'More',
    iconPath: 'M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z',
    panels: ['memory', 'settings'],
  },
];

/**
 * Mobile primary navigation. Each target is at least 56px tall for thumb reach,
 * labels are 11px, and the bar respects the iPhone home-indicator safe area.
 */
export function BottomNav({ activeTab, onTabChange }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[#070724]/95 backdrop-blur-lg border-t border-white/10 grid grid-cols-5 font-sans select-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {TABS.map((t) => {
        const isActive = t.panels.includes(activeTab);
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onTabChange(t.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center min-h-[56px] gap-0.5 px-1 transition-colors ${
              isActive ? 'text-[#c8f6f9]' : 'text-white/60 active:text-white'
            }`}
          >
            {isActive && (
              <span className="absolute top-0 inset-x-4 h-0.5 bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] rounded-full" />
            )}
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={isActive ? 2.25 : 1.8} d={t.iconPath} />
            </svg>
            <span className="text-[11px] font-medium tracking-wide">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
