'use client';

import React, { useState } from 'react';
import { ShimmerBadge } from './ShimmerBadge';

interface ErrorStateProps {
  title?: string;
  message: string;
  /** What the user can do next, shown under the message. */
  remedy?: string;
  /** Extra reassurance, e.g. "Your repository was not changed." */
  footnote?: string;
  diagnostics?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  actionLabel?: string;
  /** Optional secondary action (e.g. "Switch model"). */
  secondaryLabel?: string;
  onSecondary?: () => void;
  className?: string;
}

export function ErrorState({
  title = 'Execution interrupted',
  message,
  remedy,
  footnote,
  diagnostics,
  onRetry,
  onDismiss,
  actionLabel = 'Retry operation',
  secondaryLabel,
  onSecondary,
  className = '',
}: ErrorStateProps) {
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyDiagnostics = async () => {
    try {
      const fullDiagnosticReport = `Error: ${title}\nMessage: ${message}\n${
        diagnostics ? `\nDiagnostics:\n${diagnostics}` : ''
      }`;
      await navigator.clipboard.writeText(fullDiagnosticReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div
      role="alert"
      className={`relative rounded-lg border border-danger/30 bg-card p-5 sm:p-7 text-ink ${className}`}
    >
      <div className="flex items-start gap-4">
        {/* Warning Icon Badge */}
        <div className="flex-shrink-0 w-10 h-10 rounded-sm bg-danger/10 flex items-center justify-center text-danger">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <ShimmerBadge text="Runtime exception" variant="neutral" />
            <span className="text-xs text-danger">
              Check diagnostics
            </span>
          </div>

          <h4 className="text-base font-semibold text-ink mb-1">{title}</h4>
          <p className="text-xs text-ink-muted break-words">{message}</p>
          {remedy && <p className="mt-1.5 text-xs text-ink-soft">{remedy}</p>}
          {footnote && <p className="mt-1.5 text-xs text-ink-muted">{footnote}</p>}

          {/* Action CTAs */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {onSecondary && secondaryLabel && (
              <button
                type="button"
                onClick={onSecondary}
                className="inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] min-h-[36px] font-normal text-xs transition"
              >
                {secondaryLabel}
              </button>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-action hover:bg-action-focus text-on-action px-[22px] py-[11px] font-normal text-xs transition"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                {actionLabel}
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyDiagnostics}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-parchment text-ink px-3.5 py-2 text-xs transition"
            >
              {copied ? (
                <>
                  <svg className="w-3.5 h-3.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-success">Copied</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2"
                    />
                  </svg>
                  <span>Copy details</span>
                </>
              )}
            </button>

            {diagnostics && (
              <button
                type="button"
                onClick={() => setShowDiagnostics((prev) => !prev)}
                className="px-3 py-2 rounded-full text-ink-muted hover:text-ink text-xs transition flex items-center gap-1"
              >
                <span>{showDiagnostics ? 'Hide logs' : 'View logs'}</span>
                <span className="text-xs">{showDiagnostics ? '▲' : '▼'}</span>
              </button>
            )}

            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="ml-auto text-ink-muted hover:text-ink text-xs p-1.5 transition"
                aria-label="Dismiss error"
              >
                ✕
              </button>
            )}
          </div>

          {/* Collapsible Diagnostics Area */}
          {showDiagnostics && diagnostics && (
            <div className="mt-3 p-3 rounded-sm bg-parchment border border-hairline font-mono text-xs text-ink-soft overflow-x-auto max-h-48 whitespace-pre-wrap leading-relaxed select-all">
              {diagnostics}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
