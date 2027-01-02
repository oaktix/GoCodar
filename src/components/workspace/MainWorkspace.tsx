'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Header } from '@/components/layout/Header';
import { BottomNav, Section, useNeedsYouCount } from '@/components/layout/BottomNav';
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
type DesktopPane = 'changes' | 'code' | 'memory' | 'deploy';

const PROJECT_TABS: Array<{ id: ProjectTab; label: string }> = [
  { id: 'chat', label: 'Agent' },
  { id: 'files', label: 'Code' },
  { id: 'git', label: 'Changes' },
  { id: 'deploy', label: 'Deploy' },
  { id: 'more', label: 'More' },
];

/** Desktop side panel: project tools that sit beside the chat. Settings lives only in the rail. */
const DESKTOP_PANES: Array<{ id: DesktopPane; label: string }> = [
  { id: 'changes', label: 'Review' },
  { id: 'code', label: 'Code' },
  { id: 'memory', label: 'Memory' },
  { id: 'deploy', label: 'Deploy' },
];

const RAIL: Array<{ id: Section; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'projects', label: 'Projects' },
  { id: 'project', label: 'Workspace' },
  { id: 'activity', label: 'Activity' },
  { id: 'settings', label: 'Settings' },
];

const PRIMARY_BUTTON =
  'inline-flex items-center justify-center rounded-full bg-action text-on-action px-[22px] py-[11px] font-normal';
const GHOST_BUTTON =
  'inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal';
const CHIP_ATTENTION = 'rounded-full text-xs px-2.5 py-0.5 bg-action/10 text-action';

export function MainWorkspace() {
  const { user, isAuthenticated, isOnboarded, openAuthModal, isHydrating, logout, loginWithGitHub } = useAuth();
  const [section, setSection] = useState<Section>('home');
  const [projectTab, setProjectTab] = useState<ProjectTab>('chat');
  const [desktopPane, setDesktopPane] = useState<DesktopPane>('changes');
  // Desktop side panel is closed by default so the chat has the full width.
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  // One layout per device: desktop and mobile never mount together.
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  // Hooks must run before the auth and onboarding gates below.
  const needsYou = useNeedsYouCount(Boolean(isAuthenticated && user && isOnboarded));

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
      if (paneFor[tab]) {
        setDesktopPane(paneFor[tab]);
        setSidePanelOpen(true);
      }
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
      <div className="flex flex-col h-[100dvh] bg-canvas text-ink font-sans">
        <Header currentWorkspace="default-workspace" />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-6">
          <div className="w-16 h-16 rounded-lg bg-parchment border border-hairline flex items-center justify-center text-action">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>

          <div className="max-w-md space-y-2">
            <div className="flex justify-center mb-1">
              <span className={CHIP_ATTENTION}>Authentication gate</span>
            </div>
            <h1 className="text-2xl font-semibold text-ink tracking-tight">Access your developer workspace</h1>
            <p className="text-sm text-ink-muted leading-relaxed max-w-sm mx-auto">
              Sign in or connect your GitHub account to access autonomous agent orchestration, isolated Git branches, and serverless tools.
            </p>
          </div>

          <button onClick={openAuthModal} className={PRIMARY_BUTTON}>
            Sign in or create account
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
      <div className="flex flex-col h-[100dvh] bg-canvas text-ink font-sans">
        <Header currentWorkspace="default-workspace" />
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-6">
          <div className="w-16 h-16 rounded-lg bg-parchment border border-hairline flex items-center justify-center text-action">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div className="max-w-sm space-y-3 w-full">
            <div className="flex justify-center mb-1">
              <span className={CHIP_ATTENTION}>Workspace initialization</span>
            </div>
            <h1 className="text-2xl font-semibold text-ink tracking-tight">Setup required</h1>
            <p className="text-sm text-ink-muted leading-relaxed">Complete these foundational steps to unlock your development agent.</p>
            <ul className="space-y-2 text-left mt-2 text-sm">
              {steps.map((s, i) => (
                <li
                  key={i}
                  className={`flex items-center gap-3 px-4 py-3 rounded-sm border ${
                    s.done ? 'border-success/30 bg-success/10 text-success' : 'border-hairline bg-parchment text-ink-muted'
                  }`}
                >
                  {s.done ? (
                    <svg className="w-4 h-4 text-success shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-hairline shrink-0 flex items-center justify-center text-xs text-ink-muted font-semibold">{i + 1}</span>
                  )}
                  <span className="text-sm">{s.label}</span>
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
  // The GitHub token comes from the sign-in session. Without it, reads and writes fail, so say so up front.
  const needsGitHubReconnect = Boolean(repo) && !user?.githubAccessToken;

  const settingsContent = (
    <div className="p-4 space-y-6">
      <ErrorBoundary label="AI provider"><AiProviderSettingsPanel /></ErrorBoundary>
      <ErrorBoundary label="Notifications"><PushNotificationSettingsPanel /></ErrorBoundary>
      <ErrorBoundary label="GitHub"><GitHubConnectPanel /></ErrorBoundary>
      <ErrorBoundary label="Supabase"><SupabaseCredentialsPanel /></ErrorBoundary>
      <section aria-labelledby="account-title" className="rounded-lg border border-hairline bg-card p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p id="account-title" className="text-sm font-semibold text-ink">Account</p>
          <p className="text-xs text-ink-muted truncate">{user?.email || user?.githubUsername}</p>
        </div>
        <button type="button" onClick={logout} className={`${GHOST_BUTTON} min-h-[44px]`}>
          Sign out
        </button>
      </section>
    </div>
  );

  // Desktop: chat is the main column. A slim tool rail opens the side panel, and clicking the active tool closes it.
  const projectDesktop = (
    <div className="w-full h-full flex bg-canvas">
      <div className="flex-1 min-w-0 h-full">
        <ErrorBoundary label="Chat"><ChatView /></ErrorBoundary>
      </div>

      {sidePanelOpen && (
        <aside aria-label="Project panel" className="w-[420px] max-w-[45%] shrink-0 h-full flex flex-col border-l border-hairline bg-card">
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-hairline">
            <p className="text-sm font-semibold text-ink">{DESKTOP_PANES.find((p) => p.id === desktopPane)?.label}</p>
            <button
              type="button"
              onClick={() => setSidePanelOpen(false)}
              className="min-h-[36px] px-3 rounded-full text-xs text-ink-muted hover:text-ink hover:bg-parchment transition"
              aria-label="Close panel"
            >
              Close
            </button>
          </div>
          <div data-lenis-prevent className="flex-1 min-h-0 overflow-y-auto">
            {desktopPane === 'changes' && <ErrorBoundary label="Changes"><ChangesReviewPanel /></ErrorBoundary>}
            {desktopPane === 'code' && <ErrorBoundary label="Code editor"><MobileEditor /></ErrorBoundary>}
            {desktopPane === 'memory' && <ErrorBoundary label="Memory"><MemoryViewer /></ErrorBoundary>}
            {desktopPane === 'deploy' && <ErrorBoundary label="Deploy"><DeploymentCenterPanel /></ErrorBoundary>}
          </div>
        </aside>
      )}

      <nav aria-label="Project tools" className="w-[72px] shrink-0 h-full flex flex-col items-center gap-1 py-3 border-l border-hairline bg-canvas">
        {DESKTOP_PANES.map((p) => {
          const open = sidePanelOpen && desktopPane === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={open}
              onClick={() => {
                if (open) {
                  setSidePanelOpen(false);
                } else {
                  setDesktopPane(p.id);
                  setSidePanelOpen(true);
                }
              }}
              className={`w-full min-h-[56px] px-1 rounded-lg text-xs transition ${
                open ? 'bg-parchment text-action font-semibold' : 'text-ink-muted hover:text-ink hover:bg-parchment'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </nav>
    </div>
  );

  const projectMobile = (
    <div className="flex flex-col h-full min-h-0">
      <div className="shrink-0 flex items-center justify-between gap-2 px-2 py-1 border-b border-hairline">
        <button type="button" onClick={() => goSection('projects')} className="relative min-h-[44px] px-2 text-sm text-action flex items-center gap-2">
          ‹ Projects
          {needsYou > 0 && (
            <span aria-label={`${needsYou} need you`} className="min-w-[18px] h-[18px] px-1 rounded-full bg-action text-on-action text-xs font-semibold leading-[18px] text-center">
              {needsYou}
            </span>
          )}
        </button>
        <p className="min-w-0 truncate text-xs text-ink-muted">{repo || 'No project'}</p>
      </div>
      <div role="tablist" aria-label="Project" className="shrink-0 grid grid-cols-5 gap-1 p-1.5 border-b border-hairline">
        {PROJECT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={projectTab === t.id}
            onClick={() => setProjectTab(t.id)}
            className={`min-h-[44px] rounded-full text-xs font-semibold transition ${
              projectTab === t.id ? 'bg-parchment text-action' : 'text-ink-muted active:bg-parchment'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        data-lenis-prevent
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom,0px)]"
      >
        {projectTab === 'chat' && <ErrorBoundary label="Chat"><ChatView /></ErrorBoundary>}
        {projectTab === 'files' && <ErrorBoundary label="Code editor"><MobileEditor /></ErrorBoundary>}
        {projectTab === 'git' && (
          <div className="divide-y divide-hairline">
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
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-canvas text-ink font-sans">
      <Header currentWorkspace={repo || 'default-workspace'} />

      {needsGitHubReconnect && (
        <div role="alert" className="shrink-0 px-4 py-2.5 border-b border-danger/30 bg-danger/10 flex items-center justify-between gap-3">
          <p className="text-xs text-danger">
            GitHub session missing. The agent cannot read or write {repo} until you reconnect.
          </p>
          <button type="button" onClick={loginWithGitHub} className={`${GHOST_BUTTON} shrink-0 min-h-[36px] px-3 py-1 text-xs`}>
            Reconnect GitHub
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex">
        {isDesktop && (
          <nav aria-label="Sections" className="w-52 shrink-0 border-r border-hairline bg-card p-3 flex flex-col gap-1">
            {RAIL.map((item) => {
              const active = section === item.id || (section === 'project' && item.id === 'project');
              // The workspace entry is named after the open project.
              const label = item.id === 'project' && repo ? repo.split('/').pop() || repo : item.label;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => (item.id === 'project' ? openProject(projectTab) : goSection(item.id as Exclude<Section, 'project'>))}
                  className={`min-h-[44px] rounded-full px-3 text-left text-sm transition truncate ${
                    active ? 'bg-parchment text-action font-semibold' : 'text-ink-soft hover:bg-parchment hover:text-ink'
                  }`}
                >
                  {label}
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

      {/* Inside a project on mobile, the project's own tabs and back control are the navigation. */}
      {!isDesktop && section !== 'project' && <BottomNav section={section} onChange={goSection} needsYou={needsYou} />}

      {/* Auth Modal, Staggered Prompts & Push Notifications */}
      <AuthModal />
      <PromptsManager />
      <PushNotificationManager />
    </div>
  );
}
