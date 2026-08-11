'use client';

import React, { useState } from 'react';
import { Header } from '@/components/layout/Header';
import { BottomNav, TabType } from '@/components/layout/BottomNav';
import { ChatView } from '@/components/agent/ChatView';
import { MobileEditor } from '@/components/editor/MobileEditor';
import { MemoryViewer } from '@/components/memory/MemoryViewer';
import { GitHubConnectPanel } from '@/components/github/GitHubConnectPanel';
import { SupabaseCredentialsPanel } from '@/components/workspace/SupabaseCredentialsPanel';
import { GitDeployPanel } from '@/components/git/GitDeployPanel';
import { AuthProvider } from '@/lib/auth/auth-context';
import { AuthModal } from '@/components/auth/AuthModal';
import { PromptsManager } from '@/components/layout/PromptsManager';

export function MainWorkspace() {
  const [activeTab, setActiveTab] = useState<TabType>('chat');

  return (
    <AuthProvider>
      <div className="flex flex-col h-[100dvh] overflow-hidden bg-black text-[#f5f5f7] font-sans">
        <Header currentWorkspace="default-workspace" />

        {/* Main Workspace Body */}
        <main className="flex-1 overflow-hidden relative flex">
          {/* Mobile Screen rendering active tab */}
          <div className="w-full h-full md:hidden overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+72px)]">
            {activeTab === 'chat' && <ChatView />}
            {activeTab === 'files' && <MobileEditor />}
            {activeTab === 'memory' && <MemoryViewer />}
            {activeTab === 'git' && <GitDeployPanel />}
            {activeTab === 'deploy' && <GitDeployPanel />}
            {activeTab === 'settings' && (
              <div className="p-4 space-y-6">
                <SupabaseCredentialsPanel />
                <GitHubConnectPanel />
              </div>
            )}
          </div>

          {/* Desktop Responsive Multi-pane View */}
          <div className="hidden md:flex w-full h-full divide-x divide-white/10">
            <div className="w-1/2 h-full">
              <ChatView />
            </div>
            <div className="w-1/2 h-full flex flex-col divide-y divide-white/10 overflow-y-auto">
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
        
        {/* Auth Modal & Staggered Prompts */}
        <AuthModal />
        <PromptsManager />
      </div>
    </AuthProvider>
  );
}
