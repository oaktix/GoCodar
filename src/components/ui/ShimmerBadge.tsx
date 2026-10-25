'use client';

import React from 'react';

interface ShimmerBadgeProps {
  text: string;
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
  let styleClasses = 'bg-[#0f0f35] border-white/10 text-white';
  let beamGradient = 'from-transparent via-white/20 to-transparent';

  if (variant === 'together') {
    styleClasses = 'bg-gradient-to-r from-[#fc4c02]/20 via-[#ef2cc1]/20 to-[#bdbbff]/20 border-[#ef2cc1]/30 text-white';
    beamGradient = 'from-transparent via-[#ef2cc1]/30 to-transparent';
  } else if (variant === 'mint') {
    styleClasses = 'bg-[#c8f6f9]/10 border-[#c8f6f9]/30 text-[#c8f6f9]';
    beamGradient = 'from-transparent via-[#c8f6f9]/30 to-transparent';
  } else if (variant === 'orange') {
    styleClasses = 'bg-[#fc4c02]/15 border-[#fc4c02]/30 text-[#fc4c02]';
    beamGradient = 'from-transparent via-[#fc4c02]/30 to-transparent';
  } else if (variant === 'outline' || variant === 'neutral') {
    styleClasses = 'bg-white/5 border-white/15 text-white/80';
    beamGradient = 'from-transparent via-white/15 to-transparent';
  }

  return (
    <span
      className={`relative inline-flex items-center gap-1.5 overflow-hidden rounded-full border px-2.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-[0.06em] shadow-sm select-none ${styleClasses} ${className}`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="relative z-10">{text}</span>
      {/* Traveling Shimmer Lightbeam */}
      <span
        className={`pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer_2.8s_infinite] bg-gradient-to-r ${beamGradient}`}
      />
    </span>
  );
}
