'use client';

import React, { useEffect, useState } from 'react';
import { countNeedsYou, type Run } from '@/components/screens/inbox';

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

/**
 * Count of runs that need the user (answer or plan decision). Refreshes every minute and when the app
 * comes back to the foreground. Disabled when signed out, so no requests are made.
 */
export function useNeedsYouCount(enabled: boolean): number {
  const [needsYou, setNeedsYou] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const load = () => {
      fetch('/api/agent/runs?limit=50', { cache: 'no-store' })
        .then(async (res) => {
          if (!res.ok) return;
          const json = (await res.json()) as { data?: { runs?: Run[] } };
          if (!cancelled) setNeedsYou(countNeedsYou(json.data?.runs ?? []));
        })
        .catch(() => undefined);
    };
    load();
    const timer = setInterval(load, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled]);

  return enabled ? needsYou : 0;
}

interface BottomNavProps {
  section: Section;
  onChange: (section: Exclude<Section, 'project'>) => void;
  needsYou: number;
}

/**
 * Primary mobile navigation (Home, Projects, Activity, Settings). It is hidden inside a project, where the
 * project's own tabs and back control take over. Targets are 56px tall, and the bar respects the home indicator.
 */
export function BottomNav({ section, onChange, needsYou }: BottomNavProps) {
  const active = section === 'project' ? 'projects' : section;

  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-card border-t border-hairline grid grid-cols-4 font-sans select-none"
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
              isActive ? 'text-action' : 'text-ink-muted active:text-ink'
            }`}
          >
            {isActive && <span className="absolute top-0 inset-x-5 h-0.5 bg-action rounded-full" />}
            <span className="relative">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={isActive ? 2.25 : 1.8} d={item.iconPath} />
              </svg>
              {item.id === 'activity' && needsYou > 0 && (
                <span
                  aria-label={`${needsYou} need you`}
                  className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-action text-on-action text-xs font-semibold leading-4 text-center"
                >
                  {needsYou}
                </span>
              )}
            </span>
            <span className="text-xs font-normal">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
