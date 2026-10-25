'use client';

import React from 'react';

interface GradientTextProps {
  children: React.ReactNode;
  className?: string;
  animate?: boolean;
}

export function GradientText({
  children,
  className = '',
  animate = true,
}: GradientTextProps) {
  return (
    <span
      className={`bg-gradient-to-r from-[#fc4c02] via-[#ef2cc1] to-[#bdbbff] bg-clip-text text-transparent font-bold tracking-tight ${
        animate ? 'bg-[200%_auto] animate-[gradient_7s_ease_infinite]' : ''
      } ${className}`}
    >
      {children}
    </span>
  );
}
