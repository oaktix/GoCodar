'use client';

import React from 'react';

interface ShimmerBadgeProps {
  text: string;
  /** Kept for compatibility with existing callers. All accent variants render as the Action Blue pill. */
  variant?: 'together' | 'mint' | 'orange' | 'outline' | 'neutral';
  icon?: React.ReactNode;
  className?: string;
}

export function ShimmerBadge({
  text,
  variant = 'together',
  icon,
  className = '',
}: ShimmerBadgeProps) {
  const styleClasses =
    variant === 'outline' || variant === 'neutral'
      ? 'bg-parchment text-ink-muted border-hairline'
      : 'bg-action/10 text-action border-action/30';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-normal select-none ${styleClasses} ${className}`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{text}</span>
    </span>
  );
}
