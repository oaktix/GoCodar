import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

/**
 * Public client for client-side or anon API queries (RLS enforced)
 */
export const platformSupabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Admin client for secure server-side operations (Service Role Key)
 * PRD § 13 & 14: Never expose this client or service key to the browser.
 */
export const platformSupabaseAdmin = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
