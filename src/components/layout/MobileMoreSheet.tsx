'use client';

import React, { useEffect, useRef } from 'react';
import type { TabType } from './BottomNav';

interface MobileMoreSheetProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: TabType) => void;
}

const ITEMS: Array<{ id: TabType; label: string; hint: string }> = [
  { id: 'memory', label: 'Project memory', hint: 'Requirements, decisions and conventions in .agent/' },
  { id: 'settings', label: 'Settings', hint: 'AI provider and model, GitHub, Supabase, notifications' },
];

/** Bottom sheet that holds the secondary panels, keeping the tab bar to five items. */
export function MobileMoreSheet({ open, onClose, onNavigate }: MobileMoreSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    sheetRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="presentation">
      <button type="button" aria-label="Close menu" onClick={onClose} className="absolute inset-0 bg-black/70" tabIndex={-1} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="more-sheet-title"
        className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-white/10 bg-[#070724] p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] shadow-2xl font-sans"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" aria-hidden="true" />
        <div className="flex items-center justify-between mb-2 px-1">
          <h2 id="more-sheet-title" className="text-sm font-semibold text-white">More</h2>
          <button type="button" onClick={onClose} className="min-h-[44px] min-w-[44px] rounded-xl text-white/70 hover:text-white">
            <span aria-hidden="true">✕</span>
            <span className="sr-only">Close</span>
          </button>
        </div>

        <ul className="space-y-2">
          {ITEMS.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  onClose();
                }}
                className="w-full min-h-[64px] flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 text-left active:bg-white/10"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-white">{item.label}</span>
                  <span className="block text-xs text-white/55 truncate">{item.hint}</span>
                </span>
                <span aria-hidden="true" className="text-white/40 text-lg">›</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
