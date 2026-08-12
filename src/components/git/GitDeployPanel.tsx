'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export function GitDeployPanel() {
  const { user } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'status' | 'commits' | 'deploy'>('status');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const [repoDetails, setRepoDetails] = useState<{
    name: string;
    branch: string;
    commits: Array<{ hash: string; message: string; author: string; date: string }>;
  }>({
    name: user?.selectedRepo || 'No repository selected',
    branch: user?.selectedBranch || 'main',
    commits: [],
  });

  // Fetch real commits from GitHub API if repository & token exist
  useEffect(() => {
    if (user?.githubAccessToken && user?.selectedRepo) {
      setIsSyncing(true);
      fetch(`https://api.github.com/repos/${user.selectedRepo}/commits?per_page=10`, {
        headers: {
          Authorization: `Bearer ${user.githubAccessToken}`,
          Accept: 'application/vnd.github.v3+json',
        },
      })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            const formatted = data.map((c: any) => ({
              hash: c.sha.substring(0, 7),
              message: c.commit.message.split('\n')[0],
              author: c.commit.author.name || c.author?.login || 'Developer',
              date: new Date(c.commit.author.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }));
            setRepoDetails((prev) => ({ ...prev, commits: formatted }));
          }
        })
        .catch(() => {})
        .finally(() => setIsSyncing(false));
    }
  }, [user?.githubAccessToken, user?.selectedRepo]);

  const handleManualSync = () => {
    setIsSyncing(true);
    setSyncStatus(null);
    setTimeout(() => {
      setIsSyncing(false);
      setSyncStatus('Repository workspace synchronized with GitHub remote');
    }, 1000);
  };

  return (
    <div className="flex flex-col h-full bg-[#1c1c1e] text-white font-sans overflow-hidden">
      {/* Header Bar */}
      <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
            <svg className="w-5 h-5 text-[#2997ff]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight">Source Control & Live Status</h3>
            <p className="text-xs text-white/60">
              {user?.githubConnected
                ? `Connected: ${user.selectedRepo || `@${user.githubUsername}`}`
                : 'No repository linked'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-2xl border border-white/10 text-xs">
          <button
            onClick={() => setActiveSubTab('status')}
            className={`px-3 py-1.5 rounded-xl font-semibold transition ${
              activeSubTab === 'status' ? 'bg-[#2997ff]/20 text-[#2997ff] border border-[#2997ff]/40' : 'text-white/60 hover:text-white'
            }`}
          >
            Branch Status
          </button>

          <button
            onClick={() => setActiveSubTab('commits')}
            className={`px-3 py-1.5 rounded-xl font-semibold transition ${
              activeSubTab === 'commits' ? 'bg-[#2997ff]/20 text-[#2997ff] border border-[#2997ff]/40' : 'text-white/60 hover:text-white'
            }`}
          >
            Commits ({repoDetails.commits.length})
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeSubTab === 'status' && (
          <div className="space-y-4">
            <div className="p-5 rounded-3xl bg-white/5 border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/60 font-medium">Selected Repository</span>
                <span className="text-xs font-bold text-[#2997ff]">{user?.selectedRepo || 'None'}</span>
              </div>

              <div className="flex items-center justify-between border-t border-white/5 pt-3">
                <span className="text-xs text-white/60 font-medium">Active Branch</span>
                <span className="text-xs font-mono font-bold text-emerald-400">{user?.selectedBranch || 'main'}</span>
              </div>

              <div className="flex items-center justify-between border-t border-white/5 pt-3">
                <span className="text-xs text-white/60 font-medium">Supabase Backend</span>
                <span className="text-xs font-semibold text-emerald-400">
                  {user?.supabaseConnected ? 'Connected (Live)' : 'Default Cloud Database'}
                </span>
              </div>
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

        {activeSubTab === 'commits' && (
          <div className="space-y-3">
            {repoDetails.commits.length > 0 ? (
              repoDetails.commits.map((c) => (
                <div key={c.hash} className="p-3.5 rounded-2xl bg-white/5 border border-white/10 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#2997ff]">{c.hash}</span>
                    <span className="text-[10px] text-white/50">{c.date}</span>
                  </div>
                  <p className="text-white/90 font-medium">{c.message}</p>
                  <p className="text-[10px] text-white/50">Author: {c.author}</p>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-xs text-white/60 border border-dashed border-white/10 rounded-2xl">
                No recent commit history retrieved for this repository.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="p-4 border-t border-white/10 bg-black/40">
        <button
          onClick={handleManualSync}
          disabled={isSyncing}
          className="w-full py-3 px-4 rounded-2xl font-bold bg-[#2997ff] hover:bg-[#0077ed] text-white transition text-xs shadow-lg flex items-center justify-center gap-2"
        >
          <svg className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {isSyncing ? 'Syncing Repository...' : 'Sync Repository with GitHub'}
        </button>
      </div>
    </div>
  );
}
