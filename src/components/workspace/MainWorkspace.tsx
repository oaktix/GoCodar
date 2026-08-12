'use client';

import React, { useState } from 'react';
import { Header } from '@/components/layout/Header';
import { BottomNav, TabType } from '@/components/layout/BottomNav';
import { ChatView } from '@/components/agent/ChatView';
import { MobileEditor } from '@/components/editor/MobileEditor';
import { MemoryViewer } from '@/components/memory/MemoryViewer';
import { GitHubConnectPanel } from '@/components/github/GitHubConnectPanel';
import { AiProviderSettingsPanel } from '@/components/settings/AiProviderSettingsPanel';
import { PushNotificationSettingsPanel } from '@/components/settings/PushNotificationSettingsPanel';
import { SupabaseCredentialsPanel } from '@/components/workspace/SupabaseCredentialsPanel';
import { GitDeployPanel } from '@/components/git/GitDeployPanel';
import { DeploymentCenterPanel } from '@/components/deploy/DeploymentCenterPanel';
import { OrchestratorDashboard } from '@/components/orchestrator/OrchestratorDashboard';
import { useAuth } from '@/lib/auth/auth-context';
import { AuthModal } from '@/components/auth/AuthModal';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { PromptsManager } from '@/components/layout/PromptsManager';
import { PushNotificationManager } from '@/components/notifications/PushNotificationManager';

export function MainWorkspace() {
  const { user, isAuthenticated, isOnboarded, openAuthModal } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('chat');

  // 1. Auth Gate: If not authenticated, block workspace and prompt sign in
  if (!isAuthenticated || !user) {
    return (
      <div className="flex flex-col h-[100dvh] bg-black text-white font-sans">
        <Header currentWorkspace="default-workspace" />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#2997ff]/10 border border-[#2997ff]/20 flex items-center justify-center text-[#2997ff] shadow-xl">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>

          <div className="max-w-md space-y-2">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Authentication Required</h1>
            <p className="text-xs text-white/60 leading-relaxed">
              Please sign in or create a GoCodar account to access your AI development workspace, repositories, and tools.
            </p>
          </div>

          <button
            onClick={openAuthModal}
            className="py-3 px-8 rounded-full font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-xs shadow-lg shadow-[#2997ff]/20"
          >
            Sign In or Create Account
          </button>
        </main>
        <AuthModal />
      </div>
    );
  }

  // 2. Onboarding Gate: Missing GitHub, selected repo, or AI key
  if (!isOnboarded) {
    const steps = [
      { done: Boolean(user?.githubConnected), label: 'Connect GitHub account' },
      { done: Boolean(user?.selectedRepo), label: 'Select a repository' },
      { done: Boolean(user?.aiKeyConnected), label: 'Attach AI provider key' },
    ];
    return (
      <div className="flex flex-col h-[100dvh] bg-black text-white font-sans">
        <Header currentWorkspace="default-workspace" />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-[#2997ff]/10 border border-[#2997ff]/20 flex items-center justify-center text-[#2997ff] shadow-xl">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div className="max-w-sm space-y-3 w-full">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Setup Required</h1>
            <p className="text-xs text-white/50 leading-relaxed">Complete these steps to unlock your workspace.</p>
            <ul className="space-y-2 text-left mt-2">
              {steps.map((s, i) => (
                <li key={i} className={`flex items-center gap-3 px-4 py-3 rounded-2xl border text-xs font-semibold ${s.done ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-400' : 'border-white/10 bg-white/5 text-white/60'}`}>
                  {s.done ? (
                    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span className="w-4 h-4 rounded-full border-2 border-white/20 shrink-0 flex items-center justify-center text-[9px] text-white/30 font-bold">{i + 1}</span>
                  )}
                  {s.label}
                </li>
              ))}
            </ul>
          </div>
        </main>
        <OnboardingWizard onComplete={() => {}} />
      </div>
    );
  }

  // 3. Full Workspace Render
  return (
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
          {activeTab === 'deploy' && <DeploymentCenterPanel />}
          {activeTab === 'settings' && (
            <div className="p-4 space-y-6">
              <AiProviderSettingsPanel />
              <PushNotificationSettingsPanel />
              <GitHubConnectPanel />
              <SupabaseCredentialsPanel />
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

      {/* Orchestrator Dashboard */}
      <OrchestratorDashboard
        repo={user?.selectedRepo}
        branch={user?.selectedBranch || 'main'}
      />

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
      
      {/* Auth Modal, Staggered Prompts & Push Notifications */}
      <AuthModal />
      <PromptsManager />
      <PushNotificationManager />
    </div>
  );
}
