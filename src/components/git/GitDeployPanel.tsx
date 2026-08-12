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

interface LiveActivity {
  id: string;
  path: string;
  sha?: string;
  timestamp: number;
  status: 'pending' | 'loading' | 'done' | 'error';
  diffs?: FileDiff[];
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
    <div className="space-y-0 divide-y divide-white/5">
      {diffs.map((file, fi) => (
        <div key={fi}>
          <div className="px-3 py-1.5 bg-[#1a1d2a] flex items-center gap-2 text-[10px] font-mono">
            <span className="text-white/40 truncate flex-1">{file.filename}</span>
            <span className="text-emerald-400 shrink-0">+{file.additions}</span>
            <span className="text-rose-400 shrink-0">-{file.deletions}</span>
          </div>
          {file.patch ? (
            <div className="overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-[10px] font-mono border-collapse">
                <tbody>
                  {parsePatch(file.patch).map((line, li) => (
                    <tr
                      key={li}
                      className={`animate-row-in ${
                        line.type === 'add'
                          ? 'bg-emerald-500/10 text-emerald-300'
                          : line.type === 'del'
                          ? 'bg-rose-500/10 text-rose-300'
                          : line.type === 'header'
                          ? 'bg-blue-500/10 text-blue-400'
                          : line.type === 'no-newline'
                          ? 'text-white/25'
                          : 'text-white/50'
                      }`}
                    >
                      <td className="w-5 pl-3 select-none text-white/20 text-right pr-2">
                        {line.type === 'add' ? '+' : line.type === 'del' ? '-' : line.type === 'header' ? '~' : ' '}
                      </td>
                      <td className="pr-4 py-0.5 whitespace-pre">{line.text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-3 py-3 text-[10px] text-white/30 italic">Binary or empty patch</div>
          )}
        </div>
      ))}
    </div>
  );
}

// -- Main Component -------------------------------------------------------------

export function GitDeployPanel() {
  const { user } = useAuth();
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
    if (!user?.githubAccessToken || !user?.selectedRepo) return;
    try {
      const res = await fetch(
        `https://api.github.com/repos/${user.selectedRepo}/commits?per_page=20`,
        { headers: { Authorization: `Bearer ${user.githubAccessToken}`, Accept: 'application/vnd.github.v3+json' } }
      );
      if (!res.ok) return;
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
    if (!user?.githubAccessToken || !user?.selectedRepo) return;
    try {
      const res = await fetch(
        `https://api.github.com/repos/${user.selectedRepo}/commits/${sha}`,
        { headers: { Authorization: `Bearer ${user.githubAccessToken}`, Accept: 'application/vnd.github.v3+json' } }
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
    } catch {
      setActivities((prev) => prev.map((a) => a.id === activityId ? { ...a, status: 'error' } : a));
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
    const onFileWritten = (e: Event) => {
      const { path, sha, timestamp } = (e as CustomEvent).detail;
      const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
setActivities((prev) => [{
        id, path: path || 'unknown path', sha, timestamp: timestamp || Date.now(),
        status: sha ? 'loading' : 'pending', diffs: undefined,
      } as LiveActivity, ...prev].slice(0, 60));
      setActiveTab('live');
      setExpandedId(id);
      if (sha) setTimeout(() => fetchDiff(sha, id), 600);
      setTimeout(() => fetchCommits(), 1200);
    };
    window.addEventListener('agent:processing', onProcessing);
    window.addEventListener('agent:tool_start', onToolStart);
    window.addEventListener('agent:file_written', onFileWritten);
    return () => {
      window.removeEventListener('agent:processing', onProcessing);
      window.removeEventListener('agent:tool_start', onToolStart);
      window.removeEventListener('agent:file_written', onFileWritten);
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
    <div className="flex flex-col h-full bg-[#0c0c0e] text-white font-sans overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 space-y-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/5 border border-white/10">
              <svg className="w-4 h-4 text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">Source Control</h3>
              <p className="text-[10px] text-white/40 font-mono truncate max-w-[160px]">
                {user?.selectedRepo || 'No repository linked'}
              </p>
            </div>
          </div>
          {isAgentActive && (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold animate-border-pulse">
              <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Agent writing</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10 text-[11px]">
          {(['live', 'commits', 'status'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-1.5 rounded-lg font-semibold transition ${
                activeTab === tab
                  ? 'bg-[#2997ff]/20 text-[#2997ff] border border-[#2997ff]/30'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              {tab === 'live'
                ? `Live Diff${activities.length > 0 ? ` (${activities.length})` : ''}`
                : tab === 'commits'
                ? `Commits${commits.length > 0 ? ` (${commits.length})` : ''}`
                : 'Status'}
            </button>
          ))}
        </div>
      </div>

      {/* Scanning progress bar */}
      {isAgentActive && (
        <div className="relative h-px bg-white/5 overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#2997ff] via-emerald-400 to-[#2997ff]"
            style={{ width: `${scanProgress}%`, transition: 'width 50ms linear' }}
          />
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* LIVE DIFF TAB */}
        {activeTab === 'live' && (
          <div className="p-4 space-y-3">
            {isAgentActive && (
              <div className="rounded-2xl bg-[#0f1f12] border border-emerald-500/20 animate-border-pulse overflow-hidden">
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="relative shrink-0">
                    <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    <div className="absolute inset-0 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  </div>
                  <div>
                    <p className="text-emerald-400 text-xs font-semibold">Agent is actively writing to your repository</p>
                    {agentTool && (
                      <p className="text-[10px] text-white/40 font-mono mt-0.5">
                        Current: <span className="text-blue-400">{agentTool}</span>
                      </p>
                    )}
                  </div>
                </div>
                <div className="h-px bg-white/5 relative overflow-hidden">
                  <div className="absolute inset-y-0 w-2/5 bg-gradient-to-r from-transparent via-emerald-400/60 to-transparent animate-scan-bar" />
                </div>
              </div>
            )}

            {activities.length === 0 && (
              <div className="py-16 text-center space-y-3">
                <div className="text-4xl opacity-15 font-mono">{'</>'}</div>
                <p className="text-xs text-white/35 font-medium">No file changes yet</p>
                <p className="text-[10px] text-white/20 leading-relaxed max-w-48 mx-auto">
                  Ask the agent to build something — live diffs appear here as each file is committed.
                </p>
              </div>
            )}

            {activities.map((act) => (
              <div key={act.id} className="rounded-2xl bg-[#131316] border border-white/10 overflow-hidden animate-row-in">
                <button
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition text-left"
                  onClick={() => setExpandedId(expandedId === act.id ? null : act.id)}
                >
                  <div className="shrink-0">
                    {act.status === 'loading' && (
                      <svg className="w-3.5 h-3.5 animate-spin text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                    )}
                    {act.status === 'done' && (
                      <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                    {act.status === 'pending' && (
                      <div className="w-3.5 h-3.5 rounded-full border-2 border-white/20" />
                    )}
                    {act.status === 'error' && (
                      <svg className="w-3.5 h-3.5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )}
                  </div>
                  <span className="flex-1 font-mono text-[11px] text-white/80 truncate">{act.path}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {act.diffs && act.diffs.length > 0 && (
                      <>
                        <span className="text-[10px] text-emerald-400 font-mono">+{act.diffs.reduce((s, f) => s + f.additions, 0)}</span>
                        <span className="text-[10px] text-rose-400 font-mono">-{act.diffs.reduce((s, f) => s + f.deletions, 0)}</span>
                      </>
                    )}
                    {act.sha && (
                      <span className="text-[10px] font-mono text-white/25 hidden sm:block">{act.sha.slice(0, 7)}</span>
                    )}
                    <svg className={`w-3 h-3 text-white/30 transition-transform ${expandedId === act.id ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>

                {expandedId === act.id && (
                  <div className="border-t border-white/5">
                    {act.status === 'loading' && (
                      <div className="px-4 py-5 text-center space-y-2">
                        <svg className="w-4 h-4 animate-spin mx-auto text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        <p className="text-[10px] text-white/30 font-mono">Fetching diff from GitHub...</p>
                      </div>
                    )}
                    {act.status === 'done' && act.diffs && act.diffs.length > 0 && <DiffViewer diffs={act.diffs} />}
                    {act.status === 'done' && (!act.diffs || act.diffs.length === 0) && (
                      <div className="px-4 py-4 text-[10px] text-white/30 text-center">File committed — no patch available.</div>
                    )}
                    {act.status === 'error' && (
                      <div className="px-4 py-4 text-[10px] text-rose-400/70 text-center">Could not fetch diff from GitHub.</div>
                    )}
                    {act.status === 'pending' && (
                      <div className="px-4 py-4 text-[10px] text-white/30 text-center">No commit SHA — diff unavailable.</div>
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
            {commits.length > 0 ? (
              commits.map((c) => (
                <div key={c.hash} className="p-3.5 rounded-2xl bg-[#131316] border border-white/10 text-xs space-y-1.5 hover:bg-white/5 transition">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#2997ff] text-[11px]">{c.hash}</span>
                    <span className="text-[10px] text-white/30">{c.date}</span>
                  </div>
                  <p className="text-white/85 font-medium leading-snug">{c.message}</p>
                  <p className="text-[10px] text-white/35">by {c.author}</p>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-xs text-white/30 border border-dashed border-white/10 rounded-2xl">
                No commit history. Link a repository to see commits.
              </div>
            )}
          </div>
        )}

        {/* STATUS TAB */}
        {activeTab === 'status' && (
          <div className="p-4 space-y-4">
            <div className="p-4 rounded-2xl bg-[#131316] border border-white/10 space-y-3">
              {[
                { label: 'Repository', value: user?.selectedRepo || 'None', color: 'text-[#2997ff]' },
                { label: 'Branch', value: user?.selectedBranch || 'main', color: 'text-emerald-400' },
                { label: 'GitHub', value: user?.githubConnected ? `@${user.githubUsername}` : 'Not connected', color: user?.githubConnected ? 'text-emerald-400' : 'text-white/30' },
                { label: 'Supabase', value: user?.supabaseConnected ? 'Connected (Live)' : 'Default Cloud', color: user?.supabaseConnected ? 'text-emerald-400' : 'text-white/30' },
              ].map((item, i) => (
                <div key={i} className={`flex items-center justify-between ${i > 0 ? 'border-t border-white/5 pt-3' : ''}`}>
                  <span className="text-xs text-white/45 font-medium">{item.label}</span>
                  <span className={`text-xs font-mono font-bold ${item.color}`}>{item.value}</span>
                </div>
              ))}
            </div>
            {syncStatus && (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs flex items-center gap-2">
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
      <div className="p-4 border-t border-white/10 bg-black/40">
        <button
          onClick={handleSync}
          disabled={isSyncing}
          className="w-full py-2.5 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] disabled:opacity-50 text-white transition text-xs shadow-lg flex items-center justify-center gap-2"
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
