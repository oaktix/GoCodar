import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Platform Supabase clients (GoCodar's own project, not the user's).
 *
 * Key model (Supabase API keys, replacing the legacy anon / service_role JWTs):
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY  sb_publishable_...  safe for the browser, RLS enforced
 *   SUPABASE_SECRET_KEY                   sb_secret_...       server only, bypasses RLS
 */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const secretKey = process.env.SUPABASE_SECRET_KEY || '';

/** Public client: RLS applies. Used only where a user session is present. */
export function getPlatformPublicClient(): SupabaseClient {
  if (!supabaseUrl || !publishableKey) {
    throw new Error('Platform Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  }
  return createClient(supabaseUrl, publishableKey, { auth: { persistSession: false } });
}

/**
 * Admin client: bypasses RLS. Created lazily so a missing key fails with a clear
 * message at the call site instead of breaking module import. Never falls back to
 * the publishable key: a silent fallback hides misconfiguration.
 */
let adminClient: SupabaseClient | null = null;

export function getPlatformAdminClient(): SupabaseClient {
  if (adminClient) return adminClient;
  if (!supabaseUrl || !secretKey) {
    throw new Error('Platform Supabase admin is not configured: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY.');
  }
  if (secretKey.startsWith('sb_publishable_')) {
    throw new Error('SUPABASE_SECRET_KEY contains a publishable key. Use the secret key (sb_secret_...).');
  }
  adminClient = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return adminClient;
}
