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
  title = 'Execution Interrupted',
  message,
  remedy,
  footnote,
  diagnostics,
  onRetry,
  onDismiss,
  actionLabel = 'RETRY OPERATION',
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
      className={`relative overflow-hidden rounded-2xl border border-red-500/25 bg-gradient-to-b from-[#180816] via-[#0d071d] to-[#010120] p-5 sm:p-7 text-white shadow-xl ${className}`}
    >
      {/* Background radial highlight */}
      <div className="pointer-events-none absolute inset-0 -top-20 bg-[radial-gradient(ellipse_at_top,rgba(252,76,2,0.12),rgba(239,44,193,0.08),transparent_70%)]" />

      <div className="flex items-start gap-4 relative z-10">
        {/* Warning Icon Badge */}
        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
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
            <ShimmerBadge text="RUNTIME EXCEPTION" variant="neutral" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-red-400/80">
              Check Diagnostics
            </span>
          </div>

          <h4 className="text-base font-semibold tracking-tight text-white mb-1">{title}</h4>
          <p className="text-xs text-white/70 leading-relaxed break-words">{message}</p>
          {remedy && <p className="mt-1.5 text-xs text-[#c8f6f9]/80 leading-relaxed">{remedy}</p>}
          {footnote && <p className="mt-1.5 text-[11px] text-white/45 leading-relaxed">{footnote}</p>}

          {/* Action CTAs */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {onSecondary && secondaryLabel && (
              <button
                type="button"
                onClick={onSecondary}
                className="px-3.5 py-2 min-h-[36px] rounded-lg bg-white/5 hover:bg-white/10 text-white/85 border border-white/10 font-mono text-[11px] font-medium uppercase tracking-wider transition"
              >
                {secondaryLabel}
              </button>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] hover:opacity-95 text-white font-mono text-[11px] font-semibold uppercase tracking-wider transition-all duration-150 shadow-md shadow-[#ef2cc1]/20 active:scale-[0.98] flex items-center gap-1.5"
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
              className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 font-mono text-[11px] font-medium uppercase tracking-wider transition-all duration-150 flex items-center gap-1.5"
            >
              {copied ? (
                <>
                  <svg className="w-3.5 h-3.5 text-[#c8f6f9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-[#c8f6f9]">COPIED</span>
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
                  <span>COPY DETAILS</span>
                </>
              )}
            </button>

            {diagnostics && (
              <button
                type="button"
                onClick={() => setShowDiagnostics((prev) => !prev)}
                className="px-3 py-2 rounded-lg text-white/50 hover:text-white/80 font-mono text-[11px] uppercase tracking-wider transition flex items-center gap-1"
              >
                <span>{showDiagnostics ? 'HIDE LOGS' : 'VIEW LOGS'}</span>
                <span className="text-xs">{showDiagnostics ? '▲' : '▼'}</span>
              </button>
            )}

            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="ml-auto text-white/40 hover:text-white text-xs p-1.5 transition"
                aria-label="Dismiss error"
              >
                ✕
              </button>
            )}
          </div>

          {/* Collapsible Diagnostics Area */}
          {showDiagnostics && diagnostics && (
            <div className="mt-3 p-3 rounded-lg bg-black/60 border border-white/10 font-mono text-[10px] text-white/70 overflow-x-auto max-h-48 whitespace-pre-wrap leading-relaxed select-all">
              {diagnostics}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
