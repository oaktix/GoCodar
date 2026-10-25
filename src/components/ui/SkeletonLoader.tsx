'use client';

import React from 'react';

export function MessageSkeleton() {
  return (
    <div className="flex gap-3 max-w-[85%] self-start animate-pulse">
      {/* Avatar Skeleton */}
      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#fc4c02]/20 to-[#ef2cc1]/20 border border-white/10 shrink-0 flex items-center justify-center text-xs">
        <span className="w-2 h-2 rounded-full bg-[#ef2cc1] animate-ping" />
      </div>

      {/* Bubble Skeleton */}
      <div className="space-y-2 p-3.5 rounded-2xl bg-[#090924]/90 border border-white/10 w-72 sm:w-96 shadow-lg">
        {/* Monospace Header Eyebrow Skeleton */}
        <div className="flex items-center justify-between pb-1.5 border-b border-white/5">
          <div className="h-3 w-28 bg-white/10 rounded" />
          <div className="h-2.5 w-14 bg-white/5 rounded" />
        </div>

        {/* Text lines */}
        <div className="space-y-1.5 pt-1">
          <div className="h-3.5 w-full bg-white/10 rounded" />
          <div className="h-3.5 w-5/6 bg-white/10 rounded" />
          <div className="h-3.5 w-3/4 bg-white/10 rounded" />
        </div>

        {/* Simulated Tool Activity Bar */}
        <div className="mt-2.5 p-2 rounded-xl bg-black/40 border border-white/5 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#c8f6f9] animate-pulse" />
          <div className="h-2.5 w-36 bg-white/15 rounded" />
        </div>
      </div>
    </div>
  );
}

export function FileListSkeleton() {
  return (
    <div className="space-y-2 p-3 animate-pulse">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#070724]/70 border border-white/5"
        >
          <div className="flex items-center gap-2.5 w-full">
            <div className="w-4 h-4 rounded bg-white/10 shrink-0" />
            <div
              className="h-3 bg-white/10 rounded"
              style={{ width: `${40 + (i * 11) % 45}%` }}
            />
          </div>
          <div className="h-2.5 w-8 bg-white/5 rounded" />
        </div>
      ))}
    </div>
  );
}

export function DiffSkeleton() {
  return (
    <div className="space-y-2 p-4 animate-pulse">
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="h-4 w-40 bg-white/10 rounded" />
        <div className="flex gap-2">
          <div className="h-4 w-12 bg-emerald-500/20 rounded" />
          <div className="h-4 w-12 bg-rose-500/20 rounded" />
        </div>
      </div>
      <div className="space-y-1 pt-2">
        <div className="h-4 w-full bg-emerald-500/10 rounded" />
        <div className="h-4 w-11/12 bg-emerald-500/10 rounded" />
        <div className="h-4 w-4/5 bg-rose-500/10 rounded" />
        <div className="h-4 w-full bg-white/5 rounded" />
      </div>
    </div>
  );
}

export function CardSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`p-4 rounded-2xl bg-[#070724]/80 border border-white/10 animate-pulse space-y-3 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="h-4 w-32 bg-white/15 rounded" />
        <div className="h-3 w-16 bg-white/10 rounded" />
      </div>
      <div className="h-3 w-full bg-white/10 rounded" />
      <div className="h-3 w-4/5 bg-white/10 rounded" />
    </div>
  );
}
