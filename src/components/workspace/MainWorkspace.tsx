'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Header } from '@/components/layout/Header';
import { BottomNav, Section } from '@/components/layout/BottomNav';
import { ChatView } from '@/components/agent/ChatView';
import { ChangesReviewPanel } from '@/components/agent/ChangesReviewPanel';
import { MemoryViewer } from '@/components/memory/MemoryViewer';
import { GitHubConnectPanel } from '@/components/github/GitHubConnectPanel';
import { AiProviderSettingsPanel } from '@/components/settings/AiProviderSettingsPanel';
import { PushNotificationSettingsPanel } from '@/components/settings/PushNotificationSettingsPanel';
import { SupabaseCredentialsPanel } from '@/components/workspace/SupabaseCredentialsPanel';
import { HomeScreen } from '@/components/screens/HomeScreen';
import { ProjectsScreen } from '@/components/screens/ProjectsScreen';
import { ActivityScreen } from '@/components/screens/ActivityScreen';
import { useAuth } from '@/lib/auth/auth-context';
import { useMediaQuery, DESKTOP_QUERY } from '@/lib/hooks/use-media-query';
import { AuthModal } from '@/components/auth/AuthModal';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { PromptsManager } from '@/components/layout/PromptsManager';
import { PushNotificationManager } from '@/components/notifications/PushNotificationManager';
import { ShimmerBadge } from '@/components/ui/ShimmerBadge';
import { WorkspaceSkeleton, ListRowSkeleton } from '@/components/ui/SkeletonLoader';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';

// Heavier panels load on demand so the first mobile paint stays small.
const MobileEditor = dynamic(() => import('@/components/editor/MobileEditor').then((m) => m.MobileEditor), {
  loading: () => <ListRowSkeleton rows={5} />,
});
const GitDeployPanel = dynamic(() => import('@/components/git/GitDeployPanel').then((m) => m.GitDeployPanel), {
  loading: () => <ListRowSkeleton rows={3} />,
});
const DeploymentCenterPanel = dynamic(
  () => import('@/components/deploy/DeploymentCenterPanel').then((m) => m.DeploymentCenterPanel),
  { loading: () => <ListRowSkeleton rows={3} /> }
);

/** Tabs inside one project. */
export type ProjectTab = 'chat' | 'files' | 'git' | 'deploy' | 'more';
type DesktopPane = 'changes' | 'code' | 'memory' | 'deploy' | 'settings';

const PROJECT_TABS: Array<{ id: ProjectTab; label: string }> = [
  { id: 'chat', label: 'Agent' },
  { id: 'files', label: 'Code' },
  { id: 'git', label: 'Changes' },
  { id: 'deploy', label: 'Deploy' },
  { id: 'more', label: 'More' },
];

const DESKTOP_PANES: Array<{ id: DesktopPane; label: string }> = [
  { id: 'changes', label: 'Changes' },
  { id: 'code', label: 'Code' },
  { id: 'memory', label: 'Memory' },
  { id: 'deploy', label: 'Deploy' },
  { id: 'settings', label: 'Settings' },
];

const RAIL: Array<{ id: Section; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'projects', label: 'Projects' },
  { id: 'project', label: 'Workspace' },
  { id: 'activity', label: 'Activity' },
  { id: 'settings', label: 'Settings' },
];

export function MainWorkspace() {
  const { user, isAuthenticated, isOnboarded, openAuthModal, isHydrating, logout } = useAuth();
  const [section, setSection] = useState<Section>('home');
  const [projectTab, setProjectTab] = useState<ProjectTab>('chat');
  const [desktopPane, setDesktopPane] = useState<DesktopPane>('changes');
  // One layout per device: desktop and mobile never mount together.
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  const goSection = useCallback((s: Exclude<Section, 'project'>) => setSection(s), []);
  const openProject = useCallback((tab: ProjectTab = 'chat') => {
    setProjectTab(tab);
    setSection('project');
  }, []);

  // Chat and other panels request a tab by name. Map it onto the current structure.
  useEffect(() => {
    const handleSwitchTab = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: string }>).detail?.tab;
      if (!tab) return;
      if (tab === 'settings') {
        setSection('settings');
        return;
      }
      const projectFor: Record<string, ProjectTab> = { chat: 'chat', files: 'files', git: 'git', deploy: 'deploy', memory: 'more' };
      const paneFor: Record<string, DesktopPane> = { files: 'code', memory: 'memory', git: 'changes', deploy: 'deploy' };
      if (projectFor[tab]) openProject(projectFor[tab]);
      if (paneFor[tab]) setDesktopPane(paneFor[tab]);
    };
    window.addEventListener('switch-tab', handleSwitchTab);
    return () => window.removeEventListener('switch-tab', handleSwitchTab);
  }, [openProject]);
  // 0. Hydration: wait for the saved session so signed-in users never see the sign-in gate flash
  if (isHydrating) {
    return <WorkspaceSkeleton />;
  }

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


  // 3. Full workspace
  const repo = user?.selectedRepo;

  const settingsContent = (
    <div className="p-4 space-y-6">
      <ErrorBoundary label="AI provider"><AiProviderSettingsPanel /></ErrorBoundary>
      <ErrorBoundary label="Notifications"><PushNotificationSettingsPanel /></ErrorBoundary>
      <ErrorBoundary label="GitHub"><GitHubConnectPanel /></ErrorBoundary>
      <ErrorBoundary label="Supabase"><SupabaseCredentialsPanel /></ErrorBoundary>
      <section aria-labelledby="account-title" className="rounded-2xl border border-white/10 bg-[#070724] p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p id="account-title" className="text-sm font-semibold">Account</p>
          <p className="text-[12px] text-white/55 truncate">{user?.email || user?.githubUsername}</p>
        </div>
        <button type="button" onClick={logout} className="min-h-[44px] px-4 rounded-xl border border-rose-500/30 text-rose-300 text-sm">
          Sign out
        </button>
      </section>
    </div>
  );

  const projectDesktop = (
    <div className="w-full h-full flex divide-x divide-white/10 bg-[#010120]">
      <div className="w-1/2 h-full min-w-0">
        <ErrorBoundary label="Chat"><ChatView /></ErrorBoundary>
      </div>
      <div className="w-1/2 h-full min-w-0 flex flex-col bg-[#070724]/40">
        <div role="tablist" aria-label="Project panels" className="flex gap-1 p-2 border-b border-white/10 overflow-x-auto font-mono text-[11px] uppercase tracking-wider">
          {DESKTOP_PANES.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={desktopPane === p.id}
              onClick={() => setDesktopPane(p.id)}
              className={`min-h-[36px] px-3 rounded-lg whitespace-nowrap transition ${
                desktopPane === p.id ? 'bg-white/10 text-[#c8f6f9]' : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div data-lenis-prevent className="flex-1 min-h-0 overflow-y-auto">
          {desktopPane === 'changes' && <ErrorBoundary label="Changes"><ChangesReviewPanel /></ErrorBoundary>}
          {desktopPane === 'code' && <ErrorBoundary label="Code editor"><MobileEditor /></ErrorBoundary>}
          {desktopPane === 'memory' && <ErrorBoundary label="Memory"><MemoryViewer /></ErrorBoundary>}
          {desktopPane === 'deploy' && <ErrorBoundary label="Deploy"><DeploymentCenterPanel /></ErrorBoundary>}
          {desktopPane === 'settings' && settingsContent}
        </div>
      </div>
    </div>
  );

  const projectMobile = (
    <div className="flex flex-col h-full min-h-0">
      <div className="shrink-0 flex items-center justify-between gap-2 px-2 py-1 border-b border-white/10">
        <button type="button" onClick={() => goSection('projects')} className="min-h-[44px] px-2 text-sm text-[#c8f6f9]">
          ‹ Projects
        </button>
        <p className="min-w-0 truncate text-[12px] font-mono text-white/70">{repo || 'No project'}</p>
      </div>
      <div role="tablist" aria-label="Project" className="shrink-0 grid grid-cols-5 gap-1 p-1.5 border-b border-white/10">
        {PROJECT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={projectTab === t.id}
            onClick={() => setProjectTab(t.id)}
            className={`min-h-[44px] rounded-lg text-[12px] font-semibold transition ${
              projectTab === t.id ? 'bg-white/10 text-[#c8f6f9]' : 'text-white/60 active:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        data-lenis-prevent
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom,0px)+64px)]"
      >
        {projectTab === 'chat' && <ErrorBoundary label="Chat"><ChatView /></ErrorBoundary>}
        {projectTab === 'files' && <ErrorBoundary label="Code editor"><MobileEditor /></ErrorBoundary>}
        {projectTab === 'git' && (
          <div className="divide-y divide-white/10">
            <ErrorBoundary label="Changes"><ChangesReviewPanel /></ErrorBoundary>
            <ErrorBoundary label="Git"><GitDeployPanel /></ErrorBoundary>
          </div>
        )}
        {projectTab === 'deploy' && <ErrorBoundary label="Deploy"><DeploymentCenterPanel /></ErrorBoundary>}
        {projectTab === 'more' && (
          <div className="p-4 space-y-6">
            <ErrorBoundary label="Memory"><MemoryViewer /></ErrorBoundary>
            <ErrorBoundary label="Supabase"><SupabaseCredentialsPanel /></ErrorBoundary>
          </div>
        )}
      </div>
    </div>
  );

  let sectionContent: React.ReactNode;
  if (section === 'home') {
    sectionContent = (
      <HomeScreen
        onOpenAgent={() => openProject('chat')}
        onChooseProject={() => goSection('projects')}
        onOpenSettings={() => goSection('settings')}
        onOpenActivity={() => goSection('activity')}
      />
    );
  } else if (section === 'projects') {
    sectionContent = <ProjectsScreen onOpen={() => openProject('chat')} />;
  } else if (section === 'activity') {
    sectionContent = <ActivityScreen onOpenAgent={() => openProject('chat')} />;
  } else if (section === 'settings') {
    sectionContent = settingsContent;
  } else {
    sectionContent = isDesktop ? projectDesktop : projectMobile;
  }

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-[#010120] text-white font-sans">
      <Header currentWorkspace={repo || 'default-workspace'} />

      <div className="flex-1 min-h-0 flex">
        {isDesktop && (
          <nav aria-label="Sections" className="w-52 shrink-0 border-r border-white/10 bg-[#070724]/60 p-3 flex flex-col gap-1">
            {RAIL.map((item) => {
              const active = section === item.id || (section === 'project' && item.id === 'project');
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => (item.id === 'project' ? openProject(projectTab) : goSection(item.id as Exclude<Section, 'project'>))}
                  className={`min-h-[44px] rounded-xl px-3 text-left text-sm transition ${
                    active ? 'bg-white/10 text-[#c8f6f9]' : 'text-white/70 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}

        <main className="flex-1 min-w-0 min-h-0 relative flex flex-col">
          {section === 'project' ? (
            <div className="flex-1 min-h-0">{sectionContent}</div>
          ) : (
            <div
              data-lenis-prevent
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom,0px)+76px)] md:pb-8"
            >
              {sectionContent}
            </div>
          )}
        </main>
      </div>

      {!isDesktop && <BottomNav section={section} onChange={goSection} />}

      {/* Auth Modal, Staggered Prompts & Push Notifications */}
      <AuthModal />
      <PromptsManager />
      <PushNotificationManager />
    </div>
  );
}