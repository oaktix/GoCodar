'use client';

import React, { useState } from 'react';
import { Header } from '@/components/layout/Header';
import { BottomNav, TabType } from '@/components/layout/BottomNav';
import { ChatView } from '@/components/agent/ChatView';
import { MobileEditor } from '@/components/editor/MobileEditor';
import { MemoryViewer } from '@/components/memory/MemoryViewer';

export function MainWorkspace() {
  const [activeTab, setActiveTab] = useState<TabType>('chat');

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <Header currentWorkspace="default-workspace" />

      {/* Main Workspace Body */}
      <main className="flex-1 overflow-hidden relative flex">
        {/* Mobile Screen rendering active tab */}
        <div className="w-full h-full md:hidden">
          {activeTab === 'chat' && <ChatView />}
          {activeTab === 'files' && <MobileEditor />}
          {activeTab === 'memory' && <MemoryViewer />}
          {activeTab === 'git' && (
            <div className="p-4">
              <h2 className="text-lg font-bold mb-2">🌿 Git Status</h2>
              <p className="text-sm text-[var(--text-secondary)]">Branch: main (Clean)</p>
            </div>
          )}
          {activeTab === 'deploy' && (
            <div className="p-4">
              <h2 className="text-lg font-bold mb-2">🚀 Deployments</h2>
              <p className="text-sm text-[var(--text-secondary)]">Vercel: Ready (v1.0.0)</p>
            </div>
          )}
          {activeTab === 'settings' && (
            <div className="p-4">
              <h2 className="text-lg font-bold mb-2">⚙️ Workspace Settings</h2>
              <p className="text-sm text-[var(--text-secondary)]">Provider: OpenRouter (BYOK)</p>
            </div>
          )}
        </div>

        {/* Desktop Responsive Multi-pane View */}
        <div className="hidden md:flex w-full h-full divide-x divide-[var(--border-color)]">
          <div className="w-1/2 h-full">
            <ChatView />
          </div>
          <div className="w-1/2 h-full flex flex-col divide-y divide-[var(--border-color)]">
            <div className="h-1/2">
              <MobileEditor />
            </div>
            <div className="h-1/2">
              <MemoryViewer />
            </div>
          </div>
        </div>
      </main>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </div>
  );
}
