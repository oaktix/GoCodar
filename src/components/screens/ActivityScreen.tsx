'use client';

import React, { useEffect, useState } from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ListRowSkeleton } from '@/components/ui/SkeletonLoader';
import { timeAgo, runStatusInfo, TONE_CLASS } from './format';
import { isNeedsYou, isRunning, type Run } from './inbox';

interface ActivityScreenProps {
  onOpenAgent: () => void;
}

/**
 * Inbox. Runs are grouped so the thing that needs the user is always first:
 * Needs you (a question or a paused run), Running (working in the background), then Recent.
 */
export function ActivityScreen({ onOpenAgent }: ActivityScreenProps) {
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [error, setError] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(false);
    fetch('/api/agent/runs?limit=50', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('failed');
        const json = (await res.json()) as { data?: { runs?: Run[] } };
        if (!cancelled) setRuns(json.data?.runs ?? []);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const needsYou = (runs ?? []).filter(isNeedsYou);
  const running = (runs ?? []).filter((r) => !isNeedsYou(r) && isRunning(r));
  const recent = (runs ?? []).filter((r) => !isNeedsYou(r) && !isRunning(r));

  const renderRun = (r: Run) => {
    const info = runStatusInfo(r.status);
    const open = openId === r.id;
    return (
      <li key={r.id} className="rounded-2xl border border-white/10 bg-[#070724] overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenId(open ? null : r.id)}
          aria-expanded={open}
          className="w-full min-h-[64px] text-left px-4 py-3 flex items-start justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-sm truncate">{r.request_text || 'Agent run'}</p>
            <p className="text-[11px] text-white/50 font-mono truncate">
              {r.repo || 'no project'} · {r.mode} · {timeAgo(r.created_at)}
            </p>
          </div>
          <span className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold ${TONE_CLASS[info.tone]}`}>{info.label}</span>
        </button>
        {open && (
          <div className="px-4 pb-4 space-y-2 border-t border-white/10 pt-3 text-[13px] text-white/75">
            {r.completion_summary ? (
              <p className="whitespace-pre-wrap line-clamp-[12]">{r.completion_summary}</p>
            ) : (
              <p className="text-white/50">No summary was recorded for this run.</p>
            )}
            {r.agent_branch && <p className="text-[11px] font-mono text-white/50 break-all">Branch: {r.agent_branch}</p>}
            {typeof r.files_written === 'number' && <p className="text-[11px] text-white/50">{r.files_written} files written</p>}
            {isNeedsYou(r) && (
              <button
                type="button"
                onClick={onOpenAgent}
                className="mt-1 min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] text-white text-xs font-mono uppercase tracking-wider"
              >
                Open to answer or review
              </button>
            )}
          </div>
        )}
      </li>
    );
  };

  const section = (title: string, items: Run[]) =>
    items.length === 0 ? null : (
      <section className="space-y-2">
        <h2 className="text-[11px] font-mono uppercase tracking-wider text-white/50">
          {title} ({items.length})
        </h2>
        <ul className="space-y-2">{items.map(renderRun)}</ul>
      </section>
    );

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-3xl mx-auto">
      <header className="space-y-1">
        <p className="text-[11px] font-mono uppercase tracking-wider text-white/50">Activity</p>
        <h1 className="text-xl font-bold tracking-tight">Agent runs</h1>
        {runs !== null && needsYou.length > 0 && (
          <p className="text-xs font-mono text-amber-300">{needsYou.length} need{needsYou.length === 1 ? 's' : ''} you</p>
        )}
      </header>

      {runs === null && !error && (
        <div className="rounded-2xl border border-white/10 bg-[#070724]">
          <ListRowSkeleton rows={4} />
        </div>
      )}

      {error && (
        <ErrorState
          title="Could not load activity"
          message="The run history did not load. Check your connection and try again."
          actionLabel="RETRY"
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      )}

      {runs !== null && runs.length === 0 && (
        <EmptyState
          eyebrow="NO ACTIVITY"
          title="No agent runs yet"
          description="When the agent works on a project, each run appears here with its result and branch."
          actionLabel="Open agent"
          onAction={onOpenAgent}
        />
      )}

      {runs !== null && runs.length > 0 && (
        <div className="space-y-5">
          {section('Needs you', needsYou)}
          {section('Running', running)}
          {section('Recent', recent)}
        </div>
      )}
    </div>
  );
}
