import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

/**
 * Server-side identity. Verifies the Supabase access token sent as
 * `Authorization: Bearer <token>` and returns the signed-in user.
 * Identity is never read from request bodies or client-side storage.
 */

export interface AuthUser {
  id: string;
  email: string | null;
  githubUsername: string | null;
}

const GITHUB_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

export function bearerToken(req: Request): string | null {
  const header = req.headers.get('authorization') || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 && token.length < 4096 ? token : null;
}

export async function getAuthUser(req: Request): Promise<AuthUser | null> {
  const token = bearerToken(req);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
  if (!token || !url || !key) return null;

  try {
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return null;

    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    const login = typeof meta.user_name === 'string' ? meta.user_name : typeof meta.preferred_username === 'string' ? meta.preferred_username : '';
    return {
      id: data.user.id,
      email: data.user.email ?? null,
      githubUsername: GITHUB_LOGIN.test(login) ? login : null,
    };
  } catch {
    return null;
  }
}

/**
 * Use at the top of every protected handler:
 *   const auth = await requireUser(req); if (auth instanceof NextResponse) return auth;
 */
export async function requireUser(req: Request): Promise<AuthUser | Response> {
  const user = await getAuthUser(req);
  if (!user) {
    return NextResponse.json(
      { data: null, error: { code: 'PERMISSION_DENIED', message: 'Sign in with GitHub to continue.' } },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  return user;
}
