'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '@/components/layout/Header';
import { BottomNav, TabType } from '@/components/layout/BottomNav';
import { ChatView } from '@/components/agent/ChatView';
import { ChangesReviewPanel } from '@/components/agent/ChangesReviewPanel';
import { MobileEditor } from '@/components/editor/MobileEditor';
import { MemoryViewer } from '@/components/memory/MemoryViewer';
import { GitHubConnectPanel } from '@/components/github/GitHubConnectPanel';
import { AiProviderSettingsPanel } from '@/components/settings/AiProviderSettingsPanel';
import { PushNotificationSettingsPanel } from '@/components/settings/PushNotificationSettingsPanel';
import { SupabaseCredentialsPanel } from '@/components/workspace/SupabaseCredentialsPanel';
import { GitDeployPanel } from '@/components/git/GitDeployPanel';
import { DeploymentCenterPanel } from '@/components/deploy/DeploymentCenterPanel';
import { useAuth } from '@/lib/auth/auth-context';
import { AuthModal } from '@/components/auth/AuthModal';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { PromptsManager } from '@/components/layout/PromptsManager';
import { PushNotificationManager } from '@/components/notifications/PushNotificationManager';
import { ShimmerBadge } from '@/components/ui/ShimmerBadge';

export function MainWorkspace() {
  const { user, isAuthenticated, isOnboarded, openAuthModal } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('chat');

  // Support 1-tap tab switching events from subcomponents
  useEffect(() => {
    const handleSwitchTab = (e: Event) => {
      const customEvent = e as CustomEvent<{ tab: TabType }>;
      if (customEvent.detail?.tab) {
        setActiveTab(customEvent.detail.tab);
      }
    };
    window.addEventListener('switch-tab', handleSwitchTab);
    return () => window.removeEventListener('switch-tab', handleSwitchTab);
  }, []);

  // 1. Auth Gate: If not authenticated, block workspace and prompt sign in
  if (!isAuthenticated || !user) {
    return (
      <div className="flex flex-col h-[100dvh] bg-[#010120] text-white font-sans">
        <Header currentWorkspace="default-workspace" />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-6">
          <div className="w-16 h-16 rounded bg-gradient-to-br from-[#fc4c02]/20 via-[#ef2cc1]/20 to-[#bdbbff]/20 border border-white/15 flex items-center justify-center text-[#c8f6f9] shadow-xl shadow-[#ef2cc1]/10">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>

          <div className="max-w-md space-y-2">
            <div className="flex justify-center mb-1">
              <ShimmerBadge text="AUTHENTICATION GATE" variant="together" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Access Your Developer Workspace</h1>
            <p className="text-xs text-white/60 leading-relaxed max-w-sm mx-auto">
              Sign in or connect your GitHub account to access autonomous agent orchestration, isolated Git branches, and serverless tools.
            </p>
          </div>

          <button
            onClick={openAuthModal}
            className="py-3 px-8 rounded bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] hover:opacity-90 text-white font-mono text-xs uppercase tracking-wider font-semibold transition shadow-lg shadow-[#ef2cc1]/25"
          >
            SIGN IN OR CREATE ACCOUNT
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
      <div className="flex flex-col h-[100dvh] bg-[#010120] text-white font-sans">
        <Header currentWorkspace="default-workspace" />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-6">
          <div className="w-16 h-16 rounded bg-gradient-to-br from-[#fc4c02]/20 via-[#ef2cc1]/20 to-[#bdbbff]/20 border border-white/15 flex items-center justify-center text-[#c8f6f9] shadow-xl">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div className="max-w-sm space-y-3 w-full">
            <div className="flex justify-center mb-1">
              <ShimmerBadge text="WORKSPACE INITIALIZATION" variant="together" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Setup Required</h1>
            <p className="text-xs text-white/50 leading-relaxed">Complete these foundational steps to unlock your development agent.</p>
            <ul className="space-y-2 text-left mt-2 font-mono text-xs">
              {steps.map((s, i) => (
                <li key={i} className={`flex items-center gap-3 px-4 py-3 rounded border font-medium ${s.done ? 'border-[#c8f6f9]/30 bg-[#070724] text-[#c8f6f9]' : 'border-white/10 bg-[#070724]/50 text-white/60'}`}>
                  {s.done ? (
                    <svg className="w-4 h-4 text-[#c8f6f9] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span className="w-4 h-4 rounded border border-white/20 shrink-0 flex items-center justify-center text-[9px] text-white/40 font-bold">{i + 1}</span>
                  )}
                  <span className="uppercase tracking-wider text-[11px]">{s.label}</span>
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
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-[#010120] text-white font-sans">
      <Header currentWorkspace="default-workspace" />

      {/* Main Workspace Body */}
      <main className="flex-1 overflow-hidden relative flex">
        {/* Mobile Screen rendering active tab */}
        <div data-lenis-prevent className="w-full h-full md:hidden overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+72px)] bg-[#010120]">
          {activeTab === 'chat' && <ChatView />}
          {activeTab === 'files' && <MobileEditor />}
          {activeTab === 'memory' && <MemoryViewer />}
          {activeTab === 'git' && (
            <div className="divide-y divide-white/10">
              <ChangesReviewPanel />
              <GitDeployPanel />
            </div>
          )}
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
        <div className="hidden md:flex w-full h-full divide-x divide-white/10 bg-[#010120]">
          <div className="w-1/2 h-full">
            <ChatView />
          </div>
          <div data-lenis-prevent className="w-1/2 h-full flex flex-col divide-y divide-white/10 overflow-y-auto bg-[#070724]/40">
            <ChangesReviewPanel />
            <MobileEditor />
            <MemoryViewer />
          </div>
        </div>
      </main>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
      
      {/* Auth Modal, Staggered Prompts & Push Notifications */}
      <AuthModal />
      <PromptsManager />
      <PushNotificationManager />
    </div>
  );
}
