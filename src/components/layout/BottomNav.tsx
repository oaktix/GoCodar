'use client';

import React from 'react';

/** Top-level sections. The project workspace is opened from Home or Projects. */
export type Section = 'home' | 'projects' | 'activity' | 'settings' | 'project';

const ITEMS: Array<{ id: Exclude<Section, 'project'>; label: string; iconPath: string }> = [
  {
    id: 'home',
    label: 'Home',
    iconPath: 'M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1v-9.5z',
  },
  {
    id: 'projects',
    label: 'Projects',
    iconPath: 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z',
  },
  {
    id: 'activity',
    label: 'Activity',
    iconPath: 'M3 12h4l3-8 4 16 3-8h4',
  },
  {
    id: 'settings',
    label: 'Settings',
    iconPath: 'M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.5 7.5 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 00-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7.5 7.5 0 005.6 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1c.6.5 1.3.9 2 1.2l.4 2.6h4l.4-2.6c.7-.3 1.4-.7 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  },
];

interface BottomNavProps {
  section: Section;
  onChange: (section: Exclude<Section, 'project'>) => void;
}

/**
 * Primary mobile navigation (PRD: Home, Projects, Activity, Settings). The project workspace counts as
 * "Projects" while it is open. Targets are 56px tall, and the bar respects the home-indicator area.
 */
export function BottomNav({ section, onChange }: BottomNavProps) {
  const active = section === 'project' ? 'projects' : section;
  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-[#070724]/95 backdrop-blur-lg border-t border-white/10 grid grid-cols-4 font-sans select-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {ITEMS.map((item) => {
        const isActive = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center min-h-[60px] gap-1 px-1 transition-colors ${
              isActive ? 'text-[#c8f6f9]' : 'text-white/60 active:text-white'
            }`}
          >
            {isActive && <span className="absolute top-0 inset-x-5 h-0.5 bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] rounded-full" />}
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={isActive ? 2.25 : 1.8} d={item.iconPath} />
            </svg>
            <span className="text-[11px] font-medium tracking-wide">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
