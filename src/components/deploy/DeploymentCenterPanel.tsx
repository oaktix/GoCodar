'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { UiError, describeUiError, uiErrorFromUnknown } from '@/lib/errors/ui-errors';
import { ErrorState } from '@/components/ui/ErrorState';

interface DeployStatus {
  status: 'idle' | 'deploying' | 'success' | 'error';
  logs: string[];
  liveUrl: string | null;
}

export function DeploymentCenterPanel() {
  const { user } = useAuth();
  const [deploy, setDeploy] = useState<DeployStatus>({ status: 'idle', logs: [], liveUrl: null });
  const [deployError, setDeployError] = useState<UiError | null>(null);

  const repo = user?.selectedRepo;
  const branch = user?.selectedBranch || 'main';

  // Reset if repo changes
  useEffect(() => {
    setDeploy({ status: 'idle', logs: [], liveUrl: null });
    setDeployError(null);
  }, [repo]);

  // ── Gate: no repo selected ──
  if (!repo) {
    return (
      <div className="flex flex-col h-full items-center justify-center bg-[#1c1c1e] text-white p-8 text-center gap-5">
        <div className="p-4 rounded-2xl bg-white/5 border border-white/10">
          <svg className="w-10 h-10 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-bold text-white">No Repository Connected</p>
          <p className="text-xs text-white/50 mt-1 max-w-xs mx-auto">
            Select a GitHub repository from workspace settings before you can trigger a deployment.
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400 font-semibold">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          Connect a repo first via Settings
        </div>
      </div>
    );
  }

  const handleDeploy = async () => {
    // No simulated progress: only report what the server actually did.
    setDeploy({ status: 'deploying', logs: [`Requesting deploy of ${repo} @ ${branch}…`], liveUrl: null });
    setDeployError(null);

    try {
      const res = await fetch('/api/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo, branch, token: user?.githubAccessToken }),
      });
      const data = await res.json().catch(() => ({}));
      const serverMessage: string | undefined = data?.error?.message || (typeof data?.error === 'string' ? data.error : undefined);

      if (res.ok && data?.url) {
        setDeploy((prev) => ({ status: 'success', logs: [...prev.logs, `Deployed: ${data.url}`], liveUrl: data.url }));
        return;
      }

      // Server refused, or reported success without a live URL (not a real deployment).
      const err = res.ok
        ? describeUiError(
            'INTERNAL_ERROR',
            'The server did not return a live URL, so nothing was deployed. Direct deploys may be disabled for this server.'
          )
        : describeUiError('INTERNAL_ERROR', serverMessage || 'The deploy request failed.');
      setDeployError(err);
      setDeploy((prev) => ({ status: 'error', logs: [...prev.logs, `Failed: ${err.message}`], liveUrl: null }));
    } catch (err) {
      const mapped = uiErrorFromUnknown(err);
      setDeployError(mapped);
      setDeploy((prev) => ({ status: 'error', logs: [...prev.logs, `Failed: ${mapped.message}`], liveUrl: null }));
    }
  };

  const statusBadge = {
    idle: { label: 'Ready', color: 'text-white/50 bg-white/5 border-white/10' },
    deploying: { label: 'Deploying…', color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
    success: { label: 'Live', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
    error: { label: 'Failed', color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' },
  }[deploy.status];

  return (
    <div className="flex flex-col h-full bg-[#1c1c1e] text-white font-sans overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 shrink-0">
            <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold tracking-tight truncate">Deployment Center</h3>
            <p className="text-xs text-white/50 truncate font-mono">{repo} → {branch}</p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 shrink-0 ${statusBadge.color}`}>
          {deploy.status === 'deploying' && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />}
          {deploy.status === 'success' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
          {statusBadge.label}
        </span>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Deployment info */}
        <div className="p-5 rounded-3xl bg-white/5 border border-white/10 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-white/50">Repository</span>
            <span className="font-bold text-white font-mono">{repo}</span>
          </div>
          <div className="flex items-center justify-between border-t border-white/5 pt-3">
            <span className="text-white/50">Target Branch</span>
            <span className="font-mono text-emerald-400 font-bold">{branch}</span>
          </div>
          <div className="flex items-center justify-between border-t border-white/5 pt-3">
            <span className="text-white/50">Live URL</span>
            {deploy.liveUrl ? (
              <a
                href={deploy.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#2997ff] font-semibold hover:underline truncate max-w-[200px]"
              >
                {deploy.liveUrl}
              </a>
            ) : (
              <span className="text-white/30 italic">Not deployed yet</span>
            )}
          </div>
        </div>

        {deployError && (
          <ErrorState
            title={deployError.title}
            message={deployError.message}
            remedy={deployError.remedy}
            footnote="Your repository was not changed by this deploy attempt."
            actionLabel="TRY AGAIN"
            onRetry={handleDeploy}
          />
        )}

        {/* Terminal log */}
        {deploy.status === 'idle' && deploy.logs.length === 0 && (
          <div className="p-5 rounded-3xl border border-dashed border-white/15 text-center text-xs text-white/50 space-y-1">
            <p className="text-white/80 font-semibold">Nothing deployed yet</p>
            <p>Trigger a build to publish the selected branch. Progress from the server appears here.</p>
          </div>
        )}

        {deploy.logs.length > 0 && (
          <div className="p-4 rounded-3xl bg-black/80 border border-white/10 font-mono text-xs space-y-1.5 overflow-x-auto">
            <p className="text-white/30 text-[10px] mb-2 uppercase tracking-widest">Build Output</p>
            {deploy.logs.map((log, i) => (
              <div key={i} className={`flex items-start gap-2 ${log.startsWith('✗') ? 'text-rose-400' : log.startsWith('✓') ? 'text-emerald-400' : 'text-white/70'}`}>
                <span className="text-white/20 shrink-0">›</span>
                <span>{log}</span>
              </div>
            ))}
            {deploy.status === 'deploying' && (
              <div className="flex items-center gap-2 text-amber-400 mt-1">
                <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Running...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="p-4 border-t border-white/10 bg-black/40 space-y-2">
        {deploy.status === 'success' && deploy.liveUrl && (
          <a
            href={deploy.liveUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-semibold text-xs hover:bg-emerald-500/20 transition"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            Open Live Site
          </a>
        )}
        <button
          onClick={handleDeploy}
          disabled={deploy.status === 'deploying'}
          className="w-full py-3.5 px-4 rounded-2xl font-bold bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-white transition text-xs shadow-lg flex items-center justify-center gap-2"
        >
          <svg className={`w-4 h-4 ${deploy.status === 'deploying' ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          {deploy.status === 'deploying' ? 'Deploying...' : deploy.status === 'success' ? 'Redeploy' : 'Trigger Build & Deploy'}
        </button>
      </div>
    </div>
  );
}
