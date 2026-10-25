'use client';

import React from 'react';

export type TabType = 'chat' | 'files' | 'memory' | 'git' | 'deploy' | 'settings';

interface BottomNavProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
}

export function BottomNav({ activeTab, onTabChange }: BottomNavProps) {
  const tabs: Array<{ id: TabType; label: string; iconPath: string }> = [
    {
      id: 'chat',
      label: 'AGENT',
      iconPath: 'M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z',
    },
    {
      id: 'files',
      label: 'FILES',
      iconPath: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z',
    },
    {
      id: 'memory',
      label: 'MEMORY',
      iconPath: 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
    },
    {
      id: 'git',
      label: 'CHANGES',
      iconPath: 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4',
    },
    {
      id: 'deploy',
      label: 'DEPLOY',
      iconPath: 'M13 10V3L4 14h7v7l9-11h-7z',
    },
    {
      id: 'settings',
      label: 'CONFIG',
      iconPath: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z',
    },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[#070724]/95 backdrop-blur-lg border-t border-white/10 flex justify-around items-center h-16 px-1 md:hidden font-mono select-none">
      {tabs.map((t) => {
        const isActive = activeTab === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onTabChange(t.id)}
            className={`flex flex-col items-center justify-center flex-1 h-full py-1.5 relative transition-all duration-150 ${
              isActive ? 'text-[#c8f6f9]' : 'text-white/40 hover:text-white/80'
            }`}
          >
            {/* Active tab Together gradient top bar indicator */}
            {isActive && (
              <span className="absolute top-0 inset-x-3 h-0.5 bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] rounded-full" />
            )}

            <svg className="w-5 h-5 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={isActive ? 2.5 : 1.8} d={t.iconPath} />
            </svg>
            <span className="text-[9px] uppercase tracking-wider font-semibold">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
