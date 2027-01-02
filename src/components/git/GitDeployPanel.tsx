'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

// -- Types ---------------------------------------------------------------------

interface ParsedLine {
  type: 'header' | 'add' | 'del' | 'ctx' | 'no-newline';
  text: string;
}

interface FileDiff {
  filename: string;
  additions: number;
  deletions: number;
  patch?: string;
}

/** One committed batch (or a commit opened from history). Keyed by commit SHA. */
interface LiveActivity {
  id: string;
  files: string[];
  sha?: string;
  branch?: string;
  timestamp: number;
  status: 'loading' | 'done' | 'error';
  diffs?: FileDiff[];
  /** Why the diff could not be loaded. Shown to the user, not just a generic failure. */
  error?: string;
}

interface CommitInfo {
  hash: string;
  fullSha: string;
  message: string;
  author: string;
  date: string;
}

// -- Diff Parser ----------------------------------------------------------------

function parsePatch(patch: string): ParsedLine[] {
  if (!patch) return [];
  return patch.split('\n').map((raw) => {
    if (raw.startsWith('@@')) return { type: 'header', text: raw };
    if (raw.startsWith('+')) return { type: 'add', text: raw.slice(1) };
    if (raw.startsWith('-')) return { type: 'del', text: raw.slice(1) };
    if (raw.startsWith('\\')) return { type: 'no-newline', text: raw };
    return { type: 'ctx', text: raw.slice(1) };
  });
}

function DiffViewer({ diffs }: { diffs: FileDiff[] }) {
  return (
    <div className="space-y-0 divide-y divide-hairline">
      {diffs.map((file, fi) => (
        <div key={fi}>
          <div className="px-3 py-1.5 bg-parchment flex items-center gap-2 text-xs font-mono">
            <span className="text-ink-muted truncate flex-1">{file.filename}</span>
            <span className="text-success shrink-0">+{file.additions}</span>
            <span className="text-danger shrink-0">-{file.deletions}</span>
          </div>
          {file.patch ? (
            <div className="overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-xs font-mono border-collapse">
                <tbody>
                  {parsePatch(file.patch).map((line, li) => (
                    <tr
                      key={li}
                      className={`animate-row-in ${
                        line.type === 'add'
                          ? 'bg-success/10 text-success'
                          : line.type === 'del'
                          ? 'bg-danger/10 text-danger'
                          : line.type === 'header'
                          ? 'bg-action/10 text-action'
                          : line.type === 'no-newline'
                          ? 'text-ink-muted'
                          : 'text-ink-soft'
                      }`}
                    >
                      <td className="w-5 pl-3 select-none text-ink-muted text-right pr-2">
                        {line.type === 'add' ? '+' : line.type === 'del' ? '-' : line.type === 'header' ? '~' : ' '}
                      </td>
                      <td className="pr-4 py-0.5 whitespace-pre">{line.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-3 py-3 text-xs text-ink-muted">Binary or empty patch</div>
          )}
        </div>
      ))}
    </div>
  );
}

// -- Main Component -------------------------------------------------------------

function pluralFiles(n: number): string {
  return `${n} ${n === 1 ? 'file' : 'files'}`;
}

export function GitDeployPanel() {
  const { user, loginWithGitHub } = useAuth();
  // Browser GitHub calls need the session's GitHub token. Without it nothing below can load.
  const hasGitHubSession = Boolean(user?.githubAccessToken);
  const [commitsError, setCommitsError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'live' | 'commits' | 'status'>('live');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const [isAgentActive, setIsAgentActive] = useState(false);
  const [agentTool, setAgentTool] = useState<string>('');
  const [scanProgress, setScanProgress] = useState(0);

  const [activities, setActivities] = useState<LiveActivity[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [commits, setCommits] = useState<CommitInfo[]>([]);

  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAgentActive) { setScanProgress(0); return; }
    const id = setInterval(() => setScanProgress((p) => (p >= 92 ? 18 : p + 0.9)), 50);
    return () => clearInterval(id);
  }, [isAgentActive]);

  const fetchCommits = useCallback(async () => {
    const token = user?.githubAccessToken;
    const repo = user?.selectedRepo;
    if (!token || !repo) return;
    try {
      const res = await fetch(
        `https://api.github.com/repos/${repo}/commits?per_page=20`,
        { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.v3+json' } }
      );
      if (!res.ok) {
        setCommitsError(res.status === 401 ? 'GitHub session expired. Reconnect GitHub.' : `GitHub returned ${res.status} for the commit history.`);
        return;
      }
      setCommitsError(null);
      const data = await res.json();
      if (Array.isArray(data)) {
        setCommits(data.map((c: any) => ({
          hash: c.sha.substring(0, 7),
          fullSha: c.sha,
          message: c.commit.message.split('\n')[0],
          author: c.commit.author.name || c.author?.login || 'Developer',
          date: new Date(c.commit.author.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        })));
      }
    } catch {}
  }, [user?.githubAccessToken, user?.selectedRepo]);

  const fetchDiff = useCallback(async (sha: string, activityId: string) => {
    const token = user?.githubAccessToken;
    const repo = user?.selectedRepo;
    if (!token || !repo) return;
    try {
      const res = await fetch(
        `https://api.github.com/repos/${repo}/commits/${sha}`,
        { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.v3+json' } }
      );
      if (!res.ok) throw new Error('bad response');
      const data = await res.json();
      const diffs: FileDiff[] = (data.files || []).map((f: any) => ({
        filename: f.filename,
        additions: f.additions,
        deletions: f.deletions,
        patch: f.patch,
      }));
      setActivities((prev) => prev.map((a) => a.id === activityId ? { ...a, status: 'done', diffs } : a));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not fetch the diff.';
      setActivities((prev) => prev.map((a) => a.id === activityId ? { ...a, status: 'error', error: message } : a));
    }
  }, [user?.githubAccessToken, user?.selectedRepo]);

  useEffect(() => {
    const onProcessing = (e: Event) => {
      const { active } = (e as CustomEvent).detail;
      setIsAgentActive(active);
      if (!active) setAgentTool('');
    };
    const onToolStart = (e: Event) => {
      const { tool } = (e as CustomEvent).detail;
      setAgentTool(tool);
    };
    // One event per committed batch. Its SHA is the activity key, so the diff can be re-fetched later.
    const onCommit = (e: Event) => {
      const { sha, files, branch, timestamp } = (e as CustomEvent).detail as {
        sha: string; files: string[]; branch: string; timestamp: number;
      };
      setActivities((prev) => [{
        id: sha, files, sha, branch, timestamp, status: 'loading' as const,
      }, ...prev.filter((a) => a.id !== sha)].slice(0, 60));
      setActiveTab('live');
      setExpandedId(sha);
      void fetchDiff(sha, sha);
      setTimeout(() => fetchCommits(), 1200);
    };
    window.addEventListener('agent:processing', onProcessing);
    window.addEventListener('agent:tool_start', onToolStart);
    window.addEventListener('agent:commit', onCommit);
    return () => {
      window.removeEventListener('agent:processing', onProcessing);
      window.removeEventListener('agent:tool_start', onToolStart);
      window.removeEventListener('agent:commit', onCommit);
    };
  }, [fetchDiff, fetchCommits]);

  useEffect(() => { fetchCommits(); }, [fetchCommits]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activities.length]);

  const handleSync = async () => {
    setIsSyncing(true);
    setSyncStatus(null);
    await fetchCommits();
    setTimeout(() => { setIsSyncing(false); setSyncStatus('Synchronized with GitHub remote'); }, 800);
  };

  return (
    <div className="flex flex-col h-full bg-card text-ink font-sans overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-hairline space-y-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-sm bg-parchment">
              <svg className="w-4 h-4 text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-semibold">Source control</h3>
              <p className="text-xs text-ink-muted font-mono truncate max-w-[160px]">
                {user?.selectedRepo || 'No repository linked'}
              </p>
            </div>
          </div>
          {isAgentActive && (
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-action/10 text-action text-xs font-semibold">
              <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Agent writing</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 bg-parchment p-1 rounded-full text-xs">
          {(['live', 'commits', 'status'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-1.5 rounded-full font-semibold transition ${
                activeTab === tab
                  ? 'bg-card text-action'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab === 'live'
                ? `Live diff${activities.length > 0 ? ` (${activities.length})` : ''}`
                : tab === 'commits'
                ? `Commits${commits.length > 0 ? ` (${commits.length})` : ''}`
                : 'Status'}
            </button>
          ))}
        </div>
      </div>

      {/* Scanning progress bar */}
      {isAgentActive && (
        <div className="relative h-px bg-hairline overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-action"
            style={{ width: `${scanProgress}%`, transition: 'width 50ms linear' }}
          />
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* LIVE DIFF TAB */}
        {activeTab === 'live' && (
          <div className="p-4 space-y-3">
            {user?.selectedRepo && !hasGitHubSession && (
              <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 p-3 flex items-center justify-between gap-3">
                <p className="text-xs text-danger">GitHub session not available. Reconnect GitHub to load diffs and commits.</p>
                <button type="button" onClick={() => loginWithGitHub()} className="shrink-0 rounded-full border border-action text-action px-3 py-1 text-xs">
                  Reconnect
                </button>
              </div>
            )}
            {isAgentActive && (
              <div className="rounded-lg bg-parchment border border-hairline overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-action shrink-0" />
                  <div>
                    <p className="text-action text-xs font-semibold">Agent is actively writing to your repository</p>
                    {agentTool && (
                      <p className="text-xs text-ink-muted font-mono mt-0.5">
                        Current: <span className="text-action">{agentTool}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activities.length === 0 && commits.length === 0 && (
              <div className="py-16 text-center space-y-3">
                <div className="text-4xl text-ink-muted font-mono">{'</>'}</div>
                <p className="text-xs text-ink-muted">No commits to review yet</p>
                <p className="text-xs text-ink-muted leading-relaxed max-w-48 mx-auto">
                  Changes made by the agent show up here as soon as they are committed.
                </p>
              </div>
            )}

            {activities.length === 0 && commits.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-muted">Recent commits</p>
                {commits.slice(0, 10).map((c) => (
                  <button
                    key={c.fullSha}
                    type="button"
                    onClick={() => {
                      setActivities((prev) => [{ id: c.fullSha, files: [], sha: c.fullSha, timestamp: Date.now(), status: 'loading' as const }, ...prev.filter((a) => a.id !== c.fullSha)]);
                      setExpandedId(c.fullSha);
                      void fetchDiff(c.fullSha, c.fullSha);
                    }}
                    className="w-full text-left rounded-lg bg-card border border-hairline px-3.5 py-2.5 hover:bg-parchment transition"
                  >
                    <span className="block text-xs text-ink truncate">{c.message}</span>
                    <span className="block text-xs font-mono text-ink-muted">{c.hash} · {c.date}</span>
                  </button>
                ))}
              </div>
            )}

            {activities.map((act) => (
              <div key={act.id} className="rounded-lg bg-card border border-hairline overflow-hidden animate-row-in">
                <button
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-parchment transition text-left"
                  onClick={() => setExpandedId(expandedId === act.id ? null : act.id)}
                >
                  <div className="shrink-0">
                    {act.status === 'loading' && (
                      <svg className="w-3.5 h-3.5 animate-spin text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                    )}
                    {act.status === 'done' && (
                      <svg className="w-3.5 h-3.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                    {act.status === 'error' && (
                      <svg className="w-3.5 h-3.5 text-danger" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )}
                  </div>
                  <span className="flex-1 min-w-0">
                    <span className="block font-mono text-xs text-ink truncate">
                      {act.files.length > 0 ? act.files.join(', ') : act.sha ? `Commit ${act.sha.slice(0, 7)}` : 'Commit'}
                    </span>
                    {act.files.length > 0 && (
                      <span className="block text-xs text-ink-muted">{pluralFiles(act.files.length)}{act.branch ? ` on ${act.branch}` : ''}</span>
                    )}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {act.diffs && act.diffs.length > 0 && (
                      <>
                        <span className="text-xs text-success font-mono">+{act.diffs.reduce((s, f) => s + f.additions, 0)}</span>
                        <span className="text-xs text-danger font-mono">-{act.diffs.reduce((s, f) => s + f.deletions, 0)}</span>
                      </>
                    )}
                    {act.sha && (
                      <span className="text-xs font-mono text-ink-muted hidden sm:block">{act.sha.slice(0, 7)}</span>
                    )}
                    <svg className={`w-3 h-3 text-ink-muted transition-transform ${expandedId === act.id ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>

                {expandedId === act.id && (
                  <div className="border-t border-hairline">
                    {act.status === 'loading' && (
                      <div className="px-4 py-5 text-center space-y-2">
                        <svg className="w-4 h-4 animate-spin mx-auto text-action" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        <p className="text-xs text-ink-muted font-mono">Fetching diff from GitHub...</p>
                      </div>
                    )}
                    {act.status === 'done' && act.diffs && act.diffs.length > 0 && <DiffViewer diffs={act.diffs} />}
                    {act.status === 'done' && (!act.diffs || act.diffs.length === 0) && (
                      <div className="px-4 py-4 text-xs text-ink-muted text-center">File committed — no patch available.</div>
                    )}
                    {act.status === 'error' && (
                      <div className="px-4 py-4 text-xs text-danger text-center space-y-2">
                        <p>Could not load this diff. {act.error}</p>
                        <button type="button" onClick={() => void fetchDiff(act.sha || act.id, act.id)} className="rounded-full border border-action text-action px-3 py-1">
                          Try again
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={listEndRef} />
          </div>
        )}

        {/* COMMITS TAB */}
        {activeTab === 'commits' && (
          <div className="p-4 space-y-2.5">
            {commitsError && (
              <p role="alert" className="text-xs text-danger rounded-lg border border-danger/30 bg-danger/10 p-3">{commitsError}</p>
            )}
            {commits.length > 0 ? (
              commits.map((c) => (
                <div key={c.hash} className="p-3.5 rounded-lg bg-card border border-hairline text-xs space-y-1.5 hover:bg-parchment transition">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-action text-xs">{c.hash}</span>
                    <span className="text-xs text-ink-muted">{c.date}</span>
                  </div>
                  <p className="text-ink font-normal leading-snug">{c.message}</p>
                  <p className="text-xs text-ink-muted">by {c.author}</p>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-xs text-ink-muted border border-dashed border-hairline rounded-lg">
                No commit history. Link a repository to see commits.
              </div>
            )}
          </div>
        )}

        {/* STATUS TAB */}
        {activeTab === 'status' && (
          <div className="p-4 space-y-4">
            <div className="p-4 rounded-lg bg-card border border-hairline space-y-3">
              {[
                { label: 'Repository', value: user?.selectedRepo || 'None', color: 'text-action' },
                { label: 'Branch', value: user?.selectedBranch || 'main', color: 'text-ink' },
                { label: 'GitHub', value: user?.githubConnected ? `@${user.githubUsername}` : 'Not connected', color: user?.githubConnected ? 'text-success' : 'text-ink-muted' },
                { label: 'Supabase', value: user?.supabaseConnected ? 'Connected (Live)' : 'Default Cloud', color: user?.supabaseConnected ? 'text-success' : 'text-ink-muted' },
              ].map((item, i) => (
                <div key={i} className={`flex items-center justify-between ${i > 0 ? 'border-t border-hairline pt-3' : ''}`}>
                  <span className="text-xs text-ink-muted">{item.label}</span>
                  <span className={`text-xs font-mono font-semibold ${item.color}`}>{item.value}</span>
                </div>
              ))}
            </div>
            {syncStatus && (
              <div className="p-3 rounded-sm bg-success/10 text-success text-xs flex items-center gap-2">
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>{syncStatus}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-hairline bg-card">
        <button
          onClick={handleSync}
          disabled={isSyncing}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-action hover:bg-action-focus disabled:opacity-50 text-on-action px-[22px] py-[11px] font-normal text-xs transition"
        >
          <svg className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {isSyncing ? 'Syncing...' : 'Sync with GitHub'}
        </button>
      </div>
    </div>
  );
}
