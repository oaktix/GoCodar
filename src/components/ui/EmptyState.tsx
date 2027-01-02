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
  eyebrow = 'Ready to build',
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
      className={`flex flex-col items-center justify-center text-center p-6 sm:p-10 rounded-lg border border-hairline bg-card text-ink ${className}`}
    >
      {/* Eyebrow badge */}
      {eyebrow && (
        <div className="mb-4">
          <ShimmerBadge text={eyebrow} variant="together" />
        </div>
      )}

      {/* Hero Icon */}
      {icon && (
        <div className="mb-4 w-14 h-14 rounded-lg bg-parchment flex items-center justify-center text-ink">
          {icon}
        </div>
      )}

      {/* Title & Description */}
      <h3 className="text-lg sm:text-xl font-semibold text-ink mb-2 max-w-md">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-ink-muted max-w-sm mb-6">
        {description}
      </p>

      {/* Action Buttons */}
      {(actionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {actionLabel && (
            <button
              onClick={onAction}
              className="inline-flex items-center justify-center rounded-full bg-action hover:bg-action-focus text-on-action px-[22px] py-[11px] font-normal transition"
            >
              {actionLabel}
            </button>
          )}
          {secondaryActionLabel && (
            <button
              onClick={onSecondaryAction}
              className="inline-flex items-center justify-center rounded-full border border-action text-action bg-transparent px-[22px] py-[11px] font-normal transition"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}

      {/* Optional Prompt Suggestions Grid */}
      {suggestions && suggestions.length > 0 && (
        <div className="mt-8 pt-6 border-t border-hairline w-full max-w-lg">
          <div className="text-xs font-semibold text-ink-muted mb-3 text-left">
            Suggested prompts
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
            {suggestions.map((item, idx) => (
              <button
                key={idx}
                onClick={() => onSelectSuggestion?.(item.prompt)}
                className="p-3 rounded-sm bg-parchment hover:bg-surface border border-hairline transition text-xs group text-left"
              >
                <div className="font-semibold text-ink flex items-center justify-between">
                  <span>{item.label}</span>
                  <span className="text-ink-muted group-hover:text-action transition">→</span>
                </div>
                <div className="text-xs text-ink-muted line-clamp-1 mt-0.5">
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
