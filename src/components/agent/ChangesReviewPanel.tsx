'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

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
    case 'passed': return { text: 'Build verified', cls: 'text-emerald-400' };
    case 'queued': return { text: 'Verification running...', cls: 'text-amber-400' };
    case 'skipped': return { text: 'Nothing to build', cls: 'text-white/40' };
    case null: return { text: '', cls: '' };
    default: return { text: `Verification failed (${v})`, cls: 'text-red-400' };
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
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold tracking-tight">Changes</h2>
        <button onClick={load} disabled={busy} className="text-[10px] font-semibold text-white/50 hover:text-white transition disabled:opacity-40">
          Refresh
        </button>
      </div>

      {banner && (
        <div className={`px-3 py-2 rounded-xl border text-[11px] leading-relaxed ${
          banner.kind === 'success' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          : banner.kind === 'conflict' ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
          : 'border-red-500/30 bg-red-500/10 text-red-300'}`}>
          {banner.text}
        </div>
      )}

      {phase === 'loading' && <div className="text-[11px] text-white/40 py-6 text-center">Loading agent changes...</div>}

      {!busy && (!run || !run.agent_branch || files.length === 0) && (
        <div className="py-8 px-4 rounded-2xl border border-white/10 bg-white/[0.03] text-center space-y-1">
          <p className="text-xs font-semibold text-white/70">No pending agent changes</p>
          <p className="text-[10px] text-white/40">When the agent finishes a build task on its own branch, review and merge it here.</p>
        </div>
      )}

      {!busy && run?.agent_branch && files.length > 0 && (
        <>
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 space-y-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-mono text-white/60 truncate mr-2">{run.agent_branch}</span>
              {vLabel.text && <span className={`font-bold shrink-0 ${vLabel.cls}`}>{vLabel.text}</span>}
            </div>
            {summary && (
              <div className="text-[11px] text-white/70">
                <span className="font-semibold">{summary.filesChanged}</span> files
                <span className="text-emerald-400 font-mono"> +{summary.additions}</span>
                <span className="text-red-400 font-mono"> -{summary.deletions}</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            {files.map((f) => (
              <div key={f.filename} className="rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden">
                <button
                  onClick={() => setExpanded(expanded === f.filename ? null : f.filename)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-white/[0.04] transition"
                >
                  <span className="text-[10px] font-mono text-white/80 truncate">{f.filename}</span>
                  <span className="shrink-0 text-[10px] font-mono">
                    <span className="text-emerald-400">+{f.additions}</span>{' '}
                    <span className="text-red-400">-{f.deletions}</span>
                  </span>
                </button>
                {expanded === f.filename && f.patch && (
                  <pre className="max-h-72 overflow-auto border-t border-white/10 bg-black/60 p-3 text-[9px] leading-relaxed font-mono text-white/70 whitespace-pre">
                    {f.patch}
                  </pre>
                )}
                {expanded === f.filename && !f.patch && (
                  <div className="border-t border-white/10 px-3 py-2 text-[10px] text-white/40">
                    Diff too large or binary; open it in the Code editor.
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <button
              onClick={approveAndMerge}
              disabled={busy}
              className="flex-1 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-[11px] font-bold transition shadow-lg shadow-emerald-500/20 disabled:opacity-40"
            >
              {merging ? 'Merging...' : 'Approve & Merge'}
            </button>
            <button
              onClick={discardBranch}
              disabled={busy}
              className="py-3 px-5 rounded-full border border-white/15 text-white/70 hover:bg-white/5 text-[11px] font-bold transition disabled:opacity-40"
            >
              {discarding ? 'Discarding...' : 'Discard'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
