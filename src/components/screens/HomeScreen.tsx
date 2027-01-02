'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRowSkeleton } from '@/components/ui/SkeletonLoader';
import { timeAgo, runStatusInfo, TONE_CLASS } from './format';
import { isNeedsYou, type Run } from './inbox';

interface HomeScreenProps {
  onOpenAgent: () => void;
  onChooseProject: () => void;
  onOpenSettings: () => void;
  onOpenActivity: () => void;
}

const PRIMARY_BUTTON =
  'inline-flex items-center justify-center rounded-full bg-action text-on-action px-[22px] py-[11px] font-normal';
const GHOST_BUTTON =
  'inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal';

/** Home: what needs the user first, then the current project, then recent activity. */
export function HomeScreen({ onOpenAgent, onChooseProject, onOpenSettings, onOpenActivity }: HomeScreenProps) {
  const { user } = useAuth();
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [recentError, setRecentError] = useState(false);
  const repo = user?.selectedRepo;

  useEffect(() => {
    let cancelled = false;
    setRecentError(false);
    fetch('/api/agent/runs?limit=50', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('failed');
        const json = (await res.json()) as { data?: { runs?: Run[] } };
        if (!cancelled) setRuns(json.data?.runs ?? []);
      })
      .catch(() => {
        if (!cancelled) setRecentError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const all = runs ?? [];
  // A run waiting on the user wins: prefer the current project, otherwise the most recent one anywhere.
  const waiting = all.filter(isNeedsYou);
  const pending = waiting.find((r) => r.repo && r.repo === repo) ?? waiting[0];
  const projectRuns = repo ? all.filter((r) => r.repo === repo) : [];
  const lastRun = projectRuns[0];
  const lastStatus = lastRun ? runStatusInfo(lastRun.status) : null;
  const recent = all.slice(0, 3);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-3xl mx-auto">
      <header className="space-y-1">
        <p className="text-xs text-ink-muted">Home</p>
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          {user?.githubUsername ? `Hi, @${user.githubUsername}` : 'Welcome back'}
        </h1>
      </header>

      {/* Needs you: the single most important thing on this screen */}
      {pending && (
        <section aria-labelledby="home-pending" className="rounded-lg border border-action bg-card p-4 space-y-3">
          <div className="min-w-0">
            <p id="home-pending" className="text-xs font-semibold text-action">
              {pending.status === 'awaiting_approval' ? 'Plan ready for review' : 'The agent has a question'}
            </p>
            <p className="text-sm text-ink mt-1 line-clamp-2">{pending.request_text || 'Agent run'}</p>
            <p className="text-xs text-ink-muted truncate mt-0.5">{pending.repo || 'No project'} · {timeAgo(pending.created_at)}</p>
          </div>
          <button type="button" onClick={onOpenAgent} className={`${PRIMARY_BUTTON} w-full min-h-[48px] text-sm`}>
            {pending.status === 'awaiting_approval' ? 'Review plan' : 'Answer question'}
          </button>
        </section>
      )}

      {/* Current project */}
      {repo ? (
        <section aria-labelledby="home-project" className="rounded-lg border border-hairline bg-card p-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p id="home-project" className="text-xs text-ink-muted">Current project</p>
              <p className="text-base font-semibold text-ink truncate mt-1">{repo}</p>
              <p className="text-xs text-ink-muted truncate">Branch {user?.selectedBranch || 'main'}</p>
            </div>
            {lastStatus && (
              <span className={`shrink-0 rounded-full text-xs px-2.5 py-0.5 ${TONE_CLASS[lastStatus.tone]}`}>
                {lastStatus.label}
              </span>
            )}
          </div>
          {lastRun?.request_text && (
            <p className="text-xs text-ink-muted line-clamp-2">
              Last: {lastRun.request_text} · {timeAgo(lastRun.created_at)}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onOpenAgent} className={`${pending ? GHOST_BUTTON : PRIMARY_BUTTON} min-h-[48px] text-sm`}>
              Open agent
            </button>
            <button type="button" onClick={onChooseProject} className={`${GHOST_BUTTON} min-h-[48px] text-sm`}>
              Switch project
            </button>
          </div>
        </section>
      ) : (
        <EmptyState
          eyebrow="Start here"
          title="Choose a project to work on"
          description="Pick one of your GitHub repositories. The agent works on a separate branch, so your main branch stays untouched."
          actionLabel="Choose a project"
          onAction={onChooseProject}
        />
      )}

      {/* AI key status */}
      {!user?.aiKeyConnected && (
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full text-left rounded-lg border border-action/30 bg-action/10 p-4 min-h-[56px]"
        >
          <p className="text-sm font-semibold text-action">Connect an AI key to run the agent</p>
          <p className="text-xs text-ink-muted mt-0.5">Use your own provider key. It is tested before it is saved.</p>
        </button>
      )}

      {/* Recent activity */}
      <section aria-labelledby="home-recent" className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 id="home-recent" className="text-sm font-semibold text-ink">Recent activity</h2>
          <button type="button" onClick={onOpenActivity} className="min-h-[44px] px-2 text-xs text-action">
            See all
          </button>
        </div>

        {runs === null && !recentError && (
          <div className="rounded-lg border border-hairline bg-card">
            <ListRowSkeleton rows={2} />
          </div>
        )}
        {recentError && (
          <p role="alert" className="text-xs text-danger p-3 rounded-sm bg-danger/10 border border-danger/30">
            Could not load recent activity. Pull to refresh or try again later.
          </p>
        )}
        {runs && recent.length === 0 && (
          <p className="text-sm text-ink-muted p-4 rounded-lg border border-dashed border-hairline">
            No runs yet. Your agent runs will show up here.
          </p>
        )}
        {runs && recent.length > 0 && (
          <ul className="space-y-2">
            {recent.map((r) => {
              const info = runStatusInfo(r.status);
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-card px-3 py-3 min-h-[56px]">
                  <div className="min-w-0">
                    <p className="text-sm text-ink truncate">{r.request_text || 'Agent run'}</p>
                    <p className="text-xs text-ink-muted truncate">
                      {r.repo || 'No project'} · {timeAgo(r.created_at)}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full text-xs px-2.5 py-0.5 ${TONE_CLASS[info.tone]}`}>{info.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
