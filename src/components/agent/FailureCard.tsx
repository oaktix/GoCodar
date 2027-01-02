'use client';

import React from 'react';
import type { FailureInfo } from '@/lib/errors/failure-codes';

interface FailureCardProps {
  info: FailureInfo;
  /** Raw technical text from the run. Shown only inside "Technical details". */
  detail?: string;
  /** Planned steps that did not finish. */
  remaining?: string[];
  /** Defaults to "error". Use "partial" for runs that stopped with some work saved. */
  tone?: 'error' | 'partial';
  onRetry?: () => void;
  onSwitchModel?: () => void;
  onOpenSettings?: () => void;
  /** GitHub App install page. Without it the install action is hidden and only the cause is shown. */
  installUrl?: string;
}

const PILL_PRIMARY =
  'inline-flex items-center justify-center rounded-full bg-action hover:bg-action-focus text-on-action px-4 py-2 text-xs transition cursor-pointer';
const PILL_SECONDARY =
  'inline-flex items-center justify-center rounded-full bg-parchment hover:bg-canvas text-ink px-4 py-2 text-xs transition cursor-pointer';

export function FailureCard({
  info,
  detail,
  remaining,
  tone,
  onRetry,
  onSwitchModel,
  onOpenSettings,
  installUrl,
}: FailureCardProps) {
  const resolvedTone = tone ?? (info.code === 'RUN_INCOMPLETE' ? 'partial' : 'error');
  const isError = resolvedTone === 'error';
  const remainingSteps = (remaining ?? []).filter(Boolean);

  const action = info.action;
  const showInstall = action === 'install_github_app' && Boolean(installUrl);
  const showRetry = action === 'retry' && Boolean(onRetry);
  const showSwitchModel = action === 'switch_model' && Boolean(onSwitchModel);
  const showOpenSettings = action === 'open_settings' && Boolean(onOpenSettings);

  return (
    <div
      role="alert"
      className={`rounded-lg bg-card border p-4 sm:p-5 space-y-3 ${isError ? 'border-danger/30' : 'border-hairline'}`}
    >
      <div className="flex items-start gap-2.5">
        <div
          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
            isError ? 'bg-danger/10 text-danger' : 'bg-parchment text-ink-soft'
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
        </div>
        <div className="min-w-0">
          <p className={`text-xs mb-0.5 ${isError ? 'text-danger' : 'text-ink-muted'}`}>
            {isError ? 'Run failed' : 'Not finished'}
          </p>
          <h4 className="text-sm font-semibold text-ink">{info.title}</h4>
          <p className="text-xs text-ink-soft leading-relaxed mt-0.5">{info.cause}</p>
        </div>
      </div>

      <div className="text-xs text-ink leading-relaxed pl-9">
        <span className="text-ink-muted">Next step: </span>
        {info.nextStep}
      </div>

      {remainingSteps.length > 0 && (
        <div className="pl-9">
          <p className="text-xs text-ink-muted mb-1">Not completed</p>
          <ol className="list-decimal pl-4 space-y-0.5 text-xs text-ink-soft">
            {remainingSteps.map((step, i) => (
              <li key={`${i}-${step}`}>{step}</li>
            ))}
          </ol>
        </div>
      )}

      {(showInstall || showRetry || showSwitchModel || showOpenSettings) && (
        <div className="flex flex-wrap items-center gap-2 pl-9 pt-1">
          {showInstall && (
            <a href={installUrl} target="_blank" rel="noopener noreferrer" className={PILL_PRIMARY}>
              Install GoCodar
            </a>
          )}
          {showRetry && (
            <button type="button" onClick={onRetry} className={showInstall ? PILL_SECONDARY : PILL_PRIMARY}>
              Retry
            </button>
          )}
          {showSwitchModel && (
            <button type="button" onClick={onSwitchModel} className={PILL_SECONDARY}>
              Switch model
            </button>
          )}
          {showOpenSettings && (
            <button type="button" onClick={onOpenSettings} className={PILL_PRIMARY}>
              Open settings
            </button>
          )}
        </div>
      )}

      {detail && (
        <details className="pl-9 group">
          <summary className="text-xs text-ink-muted hover:text-ink cursor-pointer select-none">Technical details</summary>
          <pre className="mt-2 p-3 rounded-lg bg-parchment border border-hairline font-mono text-xs text-ink-muted whitespace-pre-wrap break-words max-h-40 overflow-auto select-all">
            {detail}
          </pre>
        </details>
      )}
    </div>
  );
}
