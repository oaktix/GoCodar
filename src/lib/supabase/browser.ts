'use client';

import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Browser Supabase client for GitHub sign-in (Supabase Auth, PKCE flow).
 * Uses only the PUBLISHABLE key. Returns null when the project is not configured,
 * so the app can show a clear message instead of crashing.
 */

let client: SupabaseClient | null | undefined;
let accessToken: string | null = null;

export function getBrowserSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
  if (!url || !key) {
    client = null;
    return null;
  }
  client = createClient(url, key, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  installAuthFetch();
  return client;
}

/** Called by the auth provider whenever the session changes. */
export function setAccessToken(token: string | null): void {
  accessToken = token;
}

/**
 * Attach the Supabase access token to same-origin /api requests. Every protected route
 * verifies this token on the server, so components never need to pass identity themselves.
 */
function installAuthFetch(): void {
  if (typeof window === 'undefined') return;
  const w = window as Window & { __gocodarAuthFetch?: boolean };
  if (w.__gocodarAuthFetch) return;
  w.__gocodarAuthFetch = true;

  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : '';
    const isApi = url.startsWith('/api/') || url.startsWith(`${window.location.origin}/api/`);
    if (isApi && accessToken) {
      const headers = new Headers(init.headers);
      if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${accessToken}`);
      return original(input, { ...init, headers });
    }
    return original(input, init);
  };
}
