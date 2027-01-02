'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { FileListSkeleton, DiffSkeleton } from '@/components/ui/SkeletonLoader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';

interface CompareFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
}

interface RunInfo {
  id: string;
  status: string;
  base_branch: string | null;
  agent_branch: string | null;
  completion_summary: string | null;
  files_written: number | null;
  verification_status: string | null;
  created_at: string;
}

type Phase = 'idle' | 'loading' | 'ready';

const CHIP = 'rounded-full text-xs px-2.5 py-0.5 font-semibold';
const PRIMARY_BUTTON =
  'inline-flex items-center justify-center rounded-full bg-action text-on-action px-[22px] py-[11px] font-normal';
const GHOST_BUTTON =
  'inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal';

function verificationLabel(v: string | null): { text: string; cls: string } {
  switch (v) {
    case 'passed':
      return { text: 'Build verified', cls: 'text-success' };
    case 'queued':
      return { text: 'Verification running...', cls: 'text-action animate-pulse' };
    case 'skipped':
      return { text: 'No build step', cls: 'text-ink-muted' };
    case null:
      return { text: '', cls: '' };
    default:
      return { text: `Verification failed (${v})`, cls: 'text-danger' };
  }
}

export function ChangesReviewPanel() {
  const { user } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [merging, setMerging] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [run, setRun] = useState<RunInfo | null>(null);
  const [files, setFiles] = useState<CompareFile[]>([]);
  const [summary, setSummary] = useState<{ filesChanged: number; additions: number; deletions: number } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'error' | 'conflict' | 'success'; text: string } | null>(null);

  const repo = user?.selectedRepo || '';
  const baseBranch = user?.selectedBranch || 'main';
  const token = (user as { githubAccessToken?: string } | null)?.githubAccessToken;

  const load = useCallback(async () => {
    if (!repo) return;
    setPhase('loading');
    setBanner(null);
    try {
      const runRes = await fetch(`/api/runs/latest?repo=${encodeURIComponent(repo)}`);
      if (!runRes.ok) {
        setRun(null);
        setFiles([]);
        setPhase('idle');
        return;
      }
      const runData = (await runRes.json()).data as RunInfo;
      setRun(runData);

      if (!runData.agent_branch) {
        setFiles([]);
        setPhase('idle');
        return;
      }

      const cmpRes = await fetch(
        `/api/github/compare?repo=${encodeURIComponent(repo)}&base=${encodeURIComponent(baseBranch)}&head=${encodeURIComponent(runData.agent_branch)}`,
        { headers: token ? { 'x-github-token': token } : {} }
      );
      if (!cmpRes.ok) {
        setFiles([]);
        setPhase('idle');
        const body = await cmpRes.json().catch(() => null);
        const reason = body?.error?.message as string | undefined;
        setBanner({
          kind: 'error',
          text: cmpRes.status === 401 || (cmpRes.status === 404 && !token)
            ? 'GitHub session not available. Reconnect GitHub to load this diff.'
            : `Could not load the diff for ${runData.agent_branch}. ${reason ?? ''}`.trim(),
        });
        return;
      }
      const cmpData = (await cmpRes.json()).data;
      setFiles(cmpData.files || []);
      setSummary(cmpData.summary || null);
      setPhase('ready');
    } catch {
      setPhase('idle');
      setBanner({ kind: 'error', text: 'Could not load changes.' });
    }
  }, [repo, baseBranch, token]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  const approveAndMerge = async () => {
    if (!run?.agent_branch) return;
    if (!token) {
      setBanner({ kind: 'error', text: 'GitHub session not available. Reconnect GitHub to merge.' });
      return;
    }
    if (!window.confirm(`Merge ${run.agent_branch} into ${baseBranch} on GitHub? This changes ${baseBranch}.`)) return;
    setMerging(true);
    try {
      const res = await fetch('/api/github/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { 'x-github-token': token } : {}) },
        body: JSON.stringify({ repo, base: baseBranch, head: run.agent_branch }),
      });
      const json = await res.json();
      if (res.ok && json.data?.merged) {
        setBanner({ kind: 'success', text: json.data.message });
      } else if (res.status === 409) {
        setBanner({ kind: 'conflict', text: 'Repository changed - the remote branch changed since this task started. Review changes, rebase, or restart the task.' });
      } else {
        setBanner({ kind: 'error', text: json.error?.message || 'Merge failed.' });
      }
    } catch {
      setBanner({ kind: 'error', text: 'Merge failed. Check your connection.' });
    } finally {
      setMerging(false);
      await load();
    }
  };

  const discardBranch = async () => {
    if (!run?.agent_branch) return;
    setDiscarding(true);
    try {
      const res = await fetch(`/api/github/branch?repo=${encodeURIComponent(repo)}&branch=${encodeURIComponent(run.agent_branch)}`, {
        method: 'DELETE',
        headers: token ? { 'x-github-token': token } : {},
      });
      if (res.ok || res.status === 404) {
        setBanner({ kind: 'success', text: `Discarded ${run.agent_branch}. No changes were merged.` });
      } else {
        const json = await res.json().catch(() => ({}));
        setBanner({ kind: 'error', text: json.error?.message || 'Discard failed.' });
      }
    } catch {
      setBanner({ kind: 'error', text: 'Discard failed. Check your connection.' });
    } finally {
      setDiscarding(false);
      await load();
    }
  };

  const busy = phase === 'loading' || merging || discarding;
  const vLabel = verificationLabel(run?.verification_status ?? null);

  return (
    <div className="p-4 sm:p-6 space-y-4 bg-canvas text-ink min-h-full">
      {/* Header bar */}
      <div className="flex items-center justify-between pb-3 border-b border-hairline">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-ink">
              Branch changes
            </h2>
            <span className={`${CHIP} text-ink-soft bg-parchment`}>Git review</span>
          </div>
          <p className="text-xs text-ink-muted mt-0.5">
            Compare agent workspace changes against target branch
          </p>
        </div>
        <button
          onClick={load}
          disabled={busy}
          className="px-3 py-1.5 rounded-full bg-parchment text-xs text-ink transition disabled:opacity-40"
        >
          {busy ? 'Syncing...' : 'Refresh'}
        </button>
      </div>

      {/* Error / Conflict / Success alert banner */}
      {banner && banner.kind === 'error' && (
        <ErrorState
          title="Review operation error"
          message={banner.text}
          onRetry={load}
          onDismiss={() => setBanner(null)}
        />
      )}

      {banner && banner.kind !== 'error' && (
        <div
          className={`px-4 py-3 rounded-sm border text-xs leading-relaxed ${
            banner.kind === 'success'
              ? 'border-success/30 bg-success/10 text-success'
              : 'border-action/30 bg-action/10 text-action'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Skeleton loader state */}
      {phase === 'loading' && (
        <div className="space-y-3">
          <FileListSkeleton />
          <DiffSkeleton />
        </div>
      )}

      {/* Empty state when no changes */}
      {!busy && (!run || !run.agent_branch || files.length === 0) && (
        <div className="py-6">
          <EmptyState
            eyebrow="Working tree clean"
            title="No pending agent changes"
            description="When an agent executes a build task on its isolated branch, modified files and diffs will appear here for review."
            actionLabel="Start new task"
            onAction={() => {
              window.dispatchEvent(new CustomEvent('switch-tab', { detail: { tab: 'chat' } }));
            }}
          />
        </div>
      )}

      {/* Ready state with modified files list & unified diff view */}
      {!busy && run?.agent_branch && files.length > 0 && (
        <>
          <div className="rounded-lg bg-card border border-hairline p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-muted truncate mr-2" title={run.agent_branch}>
                Branch: <span className="text-ink font-semibold font-mono">{run.agent_branch}</span>
              </span>
              {vLabel.text && (
                <span className={`font-semibold shrink-0 text-xs ${vLabel.cls}`}>
                  {vLabel.text}
                </span>
              )}
            </div>
            {summary && (
              <div className="text-xs text-ink-soft flex items-center gap-3">
                <span>
                  <strong className="text-ink">{summary.filesChanged}</strong> files modified
                </span>
                <span className="text-action">+{summary.additions}</span>
                <span className="text-ink-muted">-{summary.deletions}</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {files.map((f) => (
              <div key={f.filename} className="rounded-lg bg-card border border-hairline overflow-hidden">
                <button
                  onClick={() => setExpanded(expanded === f.filename ? null : f.filename)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-parchment transition"
                >
                  <span className="text-xs font-mono text-ink truncate">{f.filename}</span>
                  <span className="shrink-0 text-xs font-mono">
                    <span className="text-action">+{f.additions}</span>{' '}
                    <span className="text-ink-muted">-{f.deletions}</span>
                  </span>
                </button>
                {expanded === f.filename && f.patch && (
                  <pre
                    data-lenis-prevent
                    className="max-h-72 overflow-auto border-t border-hairline bg-canvas p-3 text-xs leading-relaxed font-mono text-ink-soft whitespace-pre"
                  >
                    {f.patch}
                  </pre>
                )}
                {expanded === f.filename && !f.patch && (
                  <div className="border-t border-hairline px-3.5 py-2.5 text-xs text-ink-muted">
                    Binary or large file modified; open in Code editor to view.
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              onClick={approveAndMerge}
              disabled={busy}
              className={`${PRIMARY_BUTTON} flex-1 text-sm transition disabled:opacity-40`}
            >
              {merging ? 'Merging...' : 'Approve & merge'}
            </button>
            <button
              onClick={discardBranch}
              disabled={busy}
              className={`${GHOST_BUTTON} text-sm transition disabled:opacity-40`}
            >
              {discarding ? 'Discarding...' : 'Discard'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
