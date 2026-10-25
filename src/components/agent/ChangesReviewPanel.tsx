'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { FileListSkeleton, DiffSkeleton } from '@/components/ui/SkeletonLoader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ShimmerBadge } from '@/components/ui/ShimmerBadge';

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

function verificationLabel(v: string | null): { text: string; cls: string } {
  switch (v) {
    case 'passed':
      return { text: 'BUILD VERIFIED', cls: 'text-[#c8f6f9]' };
    case 'queued':
      return { text: 'VERIFICATION RUNNING...', cls: 'text-[#ef2cc1] animate-pulse' };
    case 'skipped':
      return { text: 'NO BUILD STEP', cls: 'text-white/40' };
    case null:
      return { text: '', cls: '' };
    default:
      return { text: `VERIFICATION FAILED (${v})`, cls: 'text-red-400' };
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
        setBanner({ kind: 'error', text: 'Could not load the diff for this run.' });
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
        setBanner({ kind: 'conflict', text: 'REPOSITORY CHANGED - the remote branch changed since this task started. Review changes, rebase, or restart the task.' });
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
    <div className="p-4 sm:p-6 space-y-4 bg-[#010120] text-white min-h-full">
      {/* Header bar */}
      <div className="flex items-center justify-between pb-3 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-white uppercase font-mono">
              BRANCH CHANGES
            </h2>
            <ShimmerBadge text="GIT REVIEW" variant="neutral" />
          </div>
          <p className="text-[11px] text-white/50 mt-0.5">
            Compare agent workspace changes against target branch
          </p>
        </div>
        <button
          onClick={load}
          disabled={busy}
          className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-mono uppercase tracking-wider text-white/70 hover:text-white transition disabled:opacity-40"
        >
          {busy ? 'SYNCING...' : 'REFRESH'}
        </button>
      </div>

      {/* Error / Conflict / Success alert banner */}
      {banner && banner.kind === 'error' && (
        <ErrorState
          title="Review Operation Error"
          message={banner.text}
          onRetry={load}
          onDismiss={() => setBanner(null)}
        />
      )}

      {banner && banner.kind !== 'error' && (
        <div
          className={`px-4 py-3 rounded border text-xs font-mono uppercase tracking-wider leading-relaxed ${
            banner.kind === 'success'
              ? 'border-[#c8f6f9]/30 bg-[#070724] text-[#c8f6f9]'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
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
            eyebrow="WORKING TREE CLEAN"
            title="No Pending Agent Changes"
            description="When an agent executes a build task on its isolated branch, modified files and diffs will appear here for review."
            actionLabel="START NEW TASK"
            onAction={() => {
              window.dispatchEvent(new CustomEvent('switch-tab', { detail: { tab: 'chat' } }));
            }}
          />
        </div>
      )}

      {/* Ready state with modified files list & unified diff view */}
      {!busy && run?.agent_branch && files.length > 0 && (
        <>
          <div className="rounded bg-[#070724] border border-white/10 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-white/60 truncate mr-2" title={run.agent_branch}>
                BRANCH: <span className="text-white font-semibold">{run.agent_branch}</span>
              </span>
              {vLabel.text && (
                <span className={`font-semibold shrink-0 uppercase tracking-wider text-[10px] ${vLabel.cls}`}>
                  {vLabel.text}
                </span>
              )}
            </div>
            {summary && (
              <div className="text-xs font-mono text-white/70 flex items-center gap-3">
                <span>
                  <strong className="text-white">{summary.filesChanged}</strong> files modified
                </span>
                <span className="text-[#c8f6f9]">+{summary.additions}</span>
                <span className="text-rose-400">-{summary.deletions}</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {files.map((f) => (
              <div key={f.filename} className="rounded bg-[#070724] border border-white/10 overflow-hidden">
                <button
                  onClick={() => setExpanded(expanded === f.filename ? null : f.filename)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.04] transition"
                >
                  <span className="text-xs font-mono text-white/90 truncate">{f.filename}</span>
                  <span className="shrink-0 text-xs font-mono">
                    <span className="text-[#c8f6f9]">+{f.additions}</span>{' '}
                    <span className="text-rose-400">-{f.deletions}</span>
                  </span>
                </button>
                {expanded === f.filename && f.patch && (
                  <pre
                    data-lenis-prevent
                    className="max-h-72 overflow-auto border-t border-white/10 bg-[#010120] p-3 text-[10px] leading-relaxed font-mono text-white/80 whitespace-pre"
                  >
                    {f.patch}
                  </pre>
                )}
                {expanded === f.filename && !f.patch && (
                  <div className="border-t border-white/10 px-3.5 py-2.5 text-xs text-white/40 font-mono">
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
              className="flex-1 py-3 px-4 rounded bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] hover:opacity-90 text-white text-xs font-mono uppercase tracking-wider font-semibold transition shadow-lg shadow-[#ef2cc1]/20 disabled:opacity-40"
            >
              {merging ? 'MERGING...' : 'APPROVE & MERGE'}
            </button>
            <button
              onClick={discardBranch}
              disabled={busy}
              className="py-3 px-5 rounded bg-white/5 hover:bg-rose-500/20 border border-white/10 text-white/60 hover:text-rose-300 text-xs font-mono uppercase tracking-wider font-semibold transition disabled:opacity-40"
            >
              {discarding ? 'DISCARDING...' : 'DISCARD'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
