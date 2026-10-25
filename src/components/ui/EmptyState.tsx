'use client';

import React from 'react';
import { ShimmerBadge } from './ShimmerBadge';

interface EmptyStateProps {
  icon?: React.ReactNode;
  eyebrow?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  suggestions?: Array<{ label: string; prompt: string }>;
  onSelectSuggestion?: (prompt: string) => void;
  className?: string;
}

export function EmptyState({
  icon,
  eyebrow = 'READY TO BUILD',
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  suggestions,
  onSelectSuggestion,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`relative overflow-hidden flex flex-col items-center justify-center text-center p-6 sm:p-10 rounded-3xl border border-white/10 bg-gradient-to-b from-[#070724] via-[#040417] to-[#010120] text-white shadow-2xl ${className}`}
    >
      {/* Background radial glow */}
      <div className="pointer-events-none absolute inset-0 -top-24 bg-[radial-gradient(ellipse_at_top,rgba(239,44,193,0.12),rgba(252,76,2,0.06),transparent_65%)]" />

      {/* Eyebrow badge */}
      {eyebrow && (
        <div className="mb-4">
          <ShimmerBadge text={eyebrow} variant="together" />
        </div>
      )}

      {/* Hero Icon */}
      {icon && (
        <div className="relative mb-4 w-14 h-14 rounded-2xl bg-gradient-to-br from-[#fc4c02]/20 via-[#ef2cc1]/20 to-[#bdbbff]/20 border border-white/15 flex items-center justify-center text-[#c8f6f9] shadow-lg shadow-[#ef2cc1]/10">
          {icon}
        </div>
      )}

      {/* Title & Description */}
      <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white mb-2 max-w-md">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-white/50 max-w-sm mb-6 leading-relaxed">
        {description}
      </p>

      {/* Action Buttons */}
      {(actionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-3 relative z-10">
          {actionLabel && (
            <button
              onClick={onAction}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] hover:opacity-90 text-white font-mono text-xs font-semibold uppercase tracking-wider transition-all duration-150 shadow-lg shadow-[#ef2cc1]/25 hover:scale-[1.02] active:scale-[0.98]"
            >
              {actionLabel}
            </button>
          )}
          {secondaryActionLabel && (
            <button
              onClick={onSecondaryAction}
              className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10 font-mono text-xs font-medium uppercase tracking-wider transition-all duration-150"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}

      {/* Optional Prompt Suggestions Grid */}
      {suggestions && suggestions.length > 0 && (
        <div className="mt-8 pt-6 border-t border-white/10 w-full max-w-lg relative z-10">
          <div className="text-[10px] font-mono uppercase tracking-[0.08em] text-white/40 mb-3 text-left">
            Suggested Prompts
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
            {suggestions.map((item, idx) => (
              <button
                key={idx}
                onClick={() => onSelectSuggestion?.(item.prompt)}
                className="p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 hover:border-[#ef2cc1]/30 transition text-xs group text-left"
              >
                <div className="font-semibold text-white/90 group-hover:text-white flex items-center justify-between">
                  <span>{item.label}</span>
                  <span className="text-white/20 group-hover:text-[#c8f6f9] transition">→</span>
                </div>
                <div className="text-[11px] text-white/40 line-clamp-1 mt-0.5">
                  {item.prompt}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
