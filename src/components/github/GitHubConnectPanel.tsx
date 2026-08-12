'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';

export function GitHubConnectPanel() {
  const { user, loginWithGitHub } = useAuth();
  const isConnected = Boolean(user?.githubConnected);
  const githubUsername = user?.githubUsername || 'connected-user';

  const [selectedRepo, setSelectedRepo] = useState(isConnected ? `${githubUsername}/my-project` : '');
  const [selectedBranch, setSelectedBranch] = useState('main');
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSync = () => {
    setIsSyncing(true);
    setTimeout(() => setIsSyncing(false), 1000);
  };

  return (
    <div className="p-6 rounded-3xl bg-[#1c1c1e] border border-white/10 text-white font-sans space-y-6">
      {/* Account Status Header */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-white/10">
            <svg className="w-6 h-6 fill-current text-white" viewBox="0 0 24 24">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">GitHub Integration</h3>
            <p className="text-xs text-white/60">
              {isConnected ? `Connected as @${githubUsername}` : 'No account connected'}
            </p>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
            isConnected
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-400' : 'bg-rose-400'}`} />
          {isConnected ? 'Active' : 'Disconnected'}
        </span>
      </div>

      {/* Connected Repo Details */}
      {isConnected ? (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-white/70 mb-1.5">Select Repository</label>
            <input
              type="text"
              value={selectedRepo}
              onChange={(e) => setSelectedRepo(e.target.value)}
              placeholder="username/repository-name"
              className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400 transition"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5">Branch</label>
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400 transition"
              >
                <option value="main">main</option>
                <option value="master">master</option>
                <option value="dev">dev</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-white/70 mb-1.5">Sync Status</label>
              <div className="w-full px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white/80 flex items-center justify-between">
                <span>Up to date</span>
                <button
                  onClick={handleSync}
                  className="text-cyan-400 hover:text-cyan-300 transition"
                  title="Sync now"
                >
                  <svg className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="text-xs text-white/60 leading-relaxed p-4 rounded-2xl bg-white/5 border border-white/5">
          Connect your GitHub account to link repositories, pull code into your AI workspace, and push commit updates seamlessly.
        </div>
      )}

      {/* Action Footer */}
      <div className="pt-2">
        {!isConnected && (
          <button
            onClick={loginWithGitHub}
            className="w-full py-3 px-4 rounded-2xl text-xs font-bold bg-white text-black hover:bg-white/90 transition shadow-md flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            Connect GitHub Account
          </button>
        )}
      </div>
    </div>
  );
}
