'use client';

import React from 'react';

export type TabType = 'chat' | 'files' | 'memory' | 'git' | 'deploy' | 'settings';

interface BottomNavProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
}

export function BottomNav({ activeTab, onTabChange }: BottomNavProps) {
  const tabs: Array<{ id: TabType; label: string; icon: string }> = [
    { id: 'chat', label: 'Agent', icon: '🤖' },
    { id: 'files', label: 'Files', icon: '📁' },
    { id: 'memory', label: 'Memory', icon: '🧠' },
    { id: 'git', label: 'Git', icon: '🌿' },
    { id: 'deploy', label: 'Deploy', icon: '🚀' },
    { id: 'settings', label: 'Settings', icon: '⚙️' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[var(--bg-surface)] border-t border-[var(--border-color)] flex justify-around items-center h-16 px-2 md:hidden">
      {tabs.map((t) => {
        const isActive = activeTab === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onTabChange(t.id)}
            className={`flex flex-col items-center justify-center flex-1 h-full py-1 transition-colors ${
              isActive ? 'text-[var(--accent-color)] font-semibold' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="text-xl leading-none mb-1">{t.icon}</span>
            <span className="text-xs">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
