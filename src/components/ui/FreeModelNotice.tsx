'use client';

import React from 'react';

/**
 * Shown whenever a free (":free") model is selected. Free models are run by OpenRouter
 * upstream providers: they can be rate-limited, slow, or removed without notice, and
 * the upstream provider's data policy applies to your prompts and code.
 */
export function FreeModelNotice({ className = '' }: { className?: string }) {
  return (
    <div
      role="note"
      className={`flex items-start gap-2.5 p-3 rounded border border-amber-500/25 bg-amber-500/10 text-[11px] leading-relaxed text-amber-200 font-sans ${className}`}
    >
      <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
      </svg>
      <p>
        <strong className="font-semibold text-amber-100">Free model.</strong> Availability and quality vary and it may be
        rate-limited or removed at any time. Your prompts and code are processed by the upstream provider under its own
        data policy, which may allow training use. Do not paste secrets or private code into free models.
      </p>
    </div>
  );
}

/** True for OpenRouter free-tier slugs and entries flagged free by the catalog. */
export function isFreeModelId(id: string, isFree?: boolean): boolean {
  return Boolean(isFree) || id.endsWith(':free');
}
