'use client';

import React, { useState } from 'react';
import { Header } from '@/components/layout/Header';
import { BottomNav, TabType } from '@/components/layout/BottomNav';
import { ChatView } from '@/components/agent/ChatView';
import { MobileEditor } from '@/components/editor/MobileEditor';
import { MemoryViewer } from '@/components/memory/MemoryViewer';
import { GitHubConnectPanel } from '@/components/github/GitHubConnectPanel';
import { SupabaseCredentialsPanel } from '@/components/workspace/SupabaseCredentialsPanel';
import { AuthProvider } from '@/lib/auth/auth-context';
import { AuthModal } from '@/components/auth/AuthModal';
import { PromptsManager } from '@/components/layout/PromptsManager';

export function MainWorkspace() {
  const [activeTab, setActiveTab] = useState<TabType>('chat');

  return (
    <AuthProvider>
      <div className="flex flex-col h-screen overflow-hidden bg-black text-[#f5f5f7] font-sans">
        <Header currentWorkspace="default-workspace" />

        {/* Main Workspace Body */}
        <main className="flex-1 overflow-hidden relative flex">
          {/* Mobile Screen rendering active tab */}
          <div className="w-full h-full md:hidden overflow-y-auto">
            {activeTab === 'chat' && <ChatView />}
            {activeTab === 'files' && <MobileEditor />}
            {activeTab === 'memory' && <MemoryViewer />}
            {activeTab === 'git' && (
              <div className="p-4 space-y-4">
                <GitHubConnectPanel />
              </div>
            )}
            {activeTab === 'deploy' && (
              <div className="p-6 space-y-4">
                <h2 className="text-lg font-bold text-white tracking-tight">Deployments</h2>
                <div className="p-5 rounded-2xl bg-[#1c1c1e] border border-white/10 text-xs space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-white/60">Vercel Status:</span>
                    <span className="font-semibold text-emerald-400">Ready (GitHub Trigger)</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-white/60">Live Domain:</span>
                    <a href="https://gocodar.vercel.app" target="_blank" rel="noreferrer" className="text-cyan-400 font-mono hover:underline">
                      gocodar.vercel.app
                    </a>
                  </div>
                </div>
              </div>
            )}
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
