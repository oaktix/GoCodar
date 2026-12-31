'use client';

import { useSyncExternalStore } from 'react';

/**
 * Subscribes to a CSS media query. `serverDefault` is used during SSR and hydration,
 * so the server always renders the mobile layout (mobile-first) and the client
 * switches to desktop only when the viewport actually matches.
 */
export function useMediaQuery(query: string, serverDefault = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => serverDefault
  );
}

/** Desktop layout threshold. Matches Tailwind's md breakpoint. */
export const DESKTOP_QUERY = '(min-width: 768px)';
