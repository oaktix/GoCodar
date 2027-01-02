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
      <li key={r.id} className="rounded-lg border border-hairline bg-card overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenId(open ? null : r.id)}
          aria-expanded={open}
          className="w-full min-h-[64px] text-left px-4 py-3 flex items-start justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-sm text-ink truncate">{r.request_text || 'Agent run'}</p>
            <p className="text-xs text-ink-muted truncate">
              {r.repo || 'No project'} · {r.mode} · {timeAgo(r.created_at)}
            </p>
          </div>
          <span className={`shrink-0 rounded-full text-xs px-2.5 py-0.5 ${TONE_CLASS[info.tone]}`}>{info.label}</span>
        </button>
        {open && (
          <div className="px-4 pb-4 space-y-2 border-t border-hairline pt-3 text-sm text-ink-soft">
            {r.completion_summary ? (
              <p className="whitespace-pre-wrap line-clamp-[12]">{r.completion_summary}</p>
            ) : (
              <p className="text-ink-muted">No summary was recorded for this run.</p>
            )}
            {r.agent_branch && <p className="text-xs font-mono text-ink-muted break-all">Branch: {r.agent_branch}</p>}
            {typeof r.files_written === 'number' && <p className="text-xs text-ink-muted">{r.files_written} files written</p>}
            {isNeedsYou(r) && (
              <button
                type="button"
                onClick={onOpenAgent}
                className="mt-1 inline-flex items-center justify-center min-h-[44px] rounded-full bg-action text-on-action px-[22px] py-[11px] font-normal text-sm"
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
        <h2 className="text-sm font-semibold text-ink">
          {title} ({items.length})
        </h2>
        <ul className="space-y-2">{items.map(renderRun)}</ul>
      </section>
    );

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-3xl mx-auto">
      <header className="space-y-1">
        <p className="text-xs text-ink-muted">Activity</p>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Agent runs</h1>
        {runs !== null && needsYou.length > 0 && (
          <p className="text-xs font-semibold text-action">{needsYou.length} need{needsYou.length === 1 ? 's' : ''} you</p>
        )}
      </header>

      {runs === null && !error && (
        <div className="rounded-lg border border-hairline bg-card">
          <ListRowSkeleton rows={4} />
        </div>
      )}

      {error && (
        <ErrorState
          title="Could not load activity"
          message="The run history did not load. Check your connection and try again."
          actionLabel="Retry"
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      )}

      {runs !== null && runs.length === 0 && (
        <EmptyState
          eyebrow="No activity"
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
