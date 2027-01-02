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
      <div className="flex flex-col h-full items-center justify-center bg-card text-ink p-8 text-center gap-5">
        <div className="p-4 rounded-lg bg-parchment">
          <svg className="w-10 h-10 text-ink-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink">No repository connected</p>
          <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
            Select a GitHub repository from workspace settings before you can trigger a deployment.
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-parchment text-xs text-ink-soft">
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
    idle: { label: 'Ready', color: 'text-ink-muted bg-parchment' },
    deploying: { label: 'Deploying…', color: 'text-ink-soft bg-parchment' },
    success: { label: 'Live', color: 'text-success bg-success/10' },
    error: { label: 'Failed', color: 'text-danger bg-danger/10' },
  }[deploy.status];

  return (
    <div className="flex flex-col h-full bg-card text-ink font-sans overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-hairline flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-sm bg-parchment shrink-0">
            <svg className="w-5 h-5 text-ink" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink truncate">Deployment center</h3>
            <p className="text-xs text-ink-muted truncate font-mono">{repo} → {branch}</p>
          </div>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-xs flex items-center gap-1.5 shrink-0 ${statusBadge.color}`}>
          {deploy.status === 'deploying' && <span className="w-1.5 h-1.5 rounded-full bg-ink-muted" />}
          {deploy.status === 'success' && <span className="w-1.5 h-1.5 rounded-full bg-success" />}
          {statusBadge.label}
        </span>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Deployment info */}
        <div className="p-5 rounded-lg bg-parchment space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Repository</span>
            <span className="font-semibold text-ink font-mono">{repo}</span>
          </div>
          <div className="flex items-center justify-between border-t border-hairline pt-3">
            <span className="text-ink-muted">Target branch</span>
            <span className="font-mono text-ink font-semibold">{branch}</span>
          </div>
          <div className="flex items-center justify-between border-t border-hairline pt-3">
            <span className="text-ink-muted">Live URL</span>
            {deploy.liveUrl ? (
              <a
                href={deploy.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="text-action font-semibold hover:underline truncate max-w-[200px]"
              >
                {deploy.liveUrl}
              </a>
            ) : (
              <span className="text-ink-muted">Not deployed yet</span>
            )}
          </div>
        </div>

        {deployError && (
          <ErrorState
            title={deployError.title}
            message={deployError.message}
            remedy={deployError.remedy}
            footnote="Your repository was not changed by this deploy attempt."
            actionLabel="Try again"
            onRetry={handleDeploy}
          />
        )}

        {/* Terminal log */}
        {deploy.status === 'idle' && deploy.logs.length === 0 && (
          <div className="p-5 rounded-lg border border-dashed border-hairline text-center text-xs text-ink-muted space-y-1">
            <p className="text-ink font-semibold">Nothing deployed yet</p>
            <p>Trigger a build to publish the selected branch. Progress from the server appears here.</p>
          </div>
        )}

        {deploy.logs.length > 0 && (
          <div className="p-4 rounded-lg bg-parchment font-mono text-xs space-y-1.5 overflow-x-auto">
            <p className="text-ink-muted text-xs mb-2">Build output</p>
            {deploy.logs.map((log, i) => (
              <div key={i} className={`flex items-start gap-2 ${log.startsWith('✗') ? 'text-danger' : log.startsWith('✓') ? 'text-success' : 'text-ink-soft'}`}>
                <span className="text-ink-muted shrink-0">›</span>
                <span>{log}</span>
              </div>
            ))}
            {deploy.status === 'deploying' && (
              <div className="flex items-center gap-2 text-ink-soft mt-1">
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
      <div className="p-4 border-t border-hairline bg-card space-y-2">
        {deploy.status === 'success' && deploy.liveUrl && (
          <a
            href={deploy.liveUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 w-full rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal text-xs transition"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            Open live site
          </a>
        )}
        <button
          onClick={handleDeploy}
          disabled={deploy.status === 'deploying'}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-action hover:bg-action-focus disabled:opacity-50 disabled:cursor-not-allowed text-on-action px-[22px] py-[11px] font-normal text-xs transition"
        >
          <svg className={`w-4 h-4 ${deploy.status === 'deploying' ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          {deploy.status === 'deploying' ? 'Deploying...' : deploy.status === 'success' ? 'Redeploy' : 'Trigger build & deploy'}
        </button>
      </div>
    </div>
  );
}
