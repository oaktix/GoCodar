'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRowSkeleton } from '@/components/ui/SkeletonLoader';
import { timeAgo, runStatusInfo, TONE_CLASS } from './format';

interface RecentRun {
  id: string;
  status: string;
  repo: string | null;
  request_text: string | null;
  created_at: string;
}

interface HomeScreenProps {
  onOpenAgent: () => void;
  onChooseProject: () => void;
  onOpenSettings: () => void;
  onOpenActivity: () => void;
}

/** Home: what matters right now. Current project, its last run, AI key status, and recent activity. */
export function HomeScreen({ onOpenAgent, onChooseProject, onOpenSettings, onOpenActivity }: HomeScreenProps) {
  const { user } = useAuth();
  const [recent, setRecent] = useState<RecentRun[] | null>(null);
  const [recentError, setRecentError] = useState(false);
  const repo = user?.selectedRepo;

  useEffect(() => {
    let cancelled = false;
    setRecentError(false);
    fetch('/api/agent/runs?limit=3', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('failed');
        const json = (await res.json()) as { data?: { runs?: RecentRun[] } };
        if (!cancelled) setRecent(json.data?.runs ?? []);
      })
      .catch(() => {
        if (!cancelled) setRecentError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const projectRuns = recent?.filter((r) => r.repo && r.repo === repo) ?? [];
  const lastRun = projectRuns[0];
  const lastStatus = lastRun ? runStatusInfo(lastRun.status) : null;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-3xl mx-auto">
      <header className="space-y-1">
        <p className="text-[11px] font-mono uppercase tracking-wider text-white/50">Home</p>
        <h1 className="text-xl font-bold tracking-tight">
          {user?.githubUsername ? `Hi, @${user.githubUsername}` : 'Welcome back'}
        </h1>
      </header>

      {/* Current project */}
      {repo ? (
        <section aria-labelledby="home-project" className="rounded-2xl border border-white/10 bg-[#070724] p-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p id="home-project" className="text-[11px] font-mono uppercase tracking-wider text-white/50">Current project</p>
              <p className="text-base font-semibold truncate mt-1">{repo}</p>
              <p className="text-[12px] text-white/55 font-mono truncate">branch {user?.selectedBranch || 'main'}</p>
            </div>
            {lastStatus && (
              <span className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold ${TONE_CLASS[lastStatus.tone]}`}>
                {lastStatus.label}
              </span>
            )}
          </div>
          {lastRun?.request_text && (
            <p className="text-[12px] text-white/60 line-clamp-2">
              Last: {lastRun.request_text} · {timeAgo(lastRun.created_at)}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenAgent}
              className="min-h-[48px] rounded-xl bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] text-white text-sm font-semibold"
            >
              Open agent
            </button>
            <button
              type="button"
              onClick={onChooseProject}
              className="min-h-[48px] rounded-xl border border-white/15 text-sm font-semibold text-white/85 hover:bg-white/5"
            >
              Switch project
            </button>
          </div>
        </section>
      ) : (
        <EmptyState
          eyebrow="START HERE"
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
          className="w-full text-left rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 min-h-[56px]"
        >
          <p className="text-sm font-semibold text-amber-200">Connect an AI key to run the agent</p>
          <p className="text-[12px] text-amber-200/75 mt-0.5">Use your own provider key. It is tested before it is saved.</p>
        </button>
      )}

      {/* Recent activity */}
      <section aria-labelledby="home-recent" className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 id="home-recent" className="text-[11px] font-mono uppercase tracking-wider text-white/50">Recent activity</h2>
          <button type="button" onClick={onOpenActivity} className="min-h-[44px] px-2 text-[12px] text-[#c8f6f9]">
            See all
          </button>
        </div>

        {recent === null && !recentError && (
          <div className="rounded-2xl border border-white/10 bg-[#070724]">
            <ListRowSkeleton rows={2} />
          </div>
        )}
        {recentError && (
          <p role="alert" className="text-[12px] text-rose-300 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
            Could not load recent activity. Pull to refresh or try again later.
          </p>
        )}
        {recent && recent.length === 0 && (
          <p className="text-[13px] text-white/55 p-4 rounded-2xl border border-dashed border-white/15">
            No runs yet. Your agent runs will show up here.
          </p>
        )}
        {recent && recent.length > 0 && (
          <ul className="space-y-2">
            {recent.map((r) => {
              const info = runStatusInfo(r.status);
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#070724] px-3 py-3 min-h-[56px]">
                  <div className="min-w-0">
                    <p className="text-sm truncate">{r.request_text || 'Agent run'}</p>
                    <p className="text-[11px] text-white/50 font-mono truncate">
                      {r.repo || 'no project'} · {timeAgo(r.created_at)}
                    </p>
                  </div>
                  <span className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold ${TONE_CLASS[info.tone]}`}>{info.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
