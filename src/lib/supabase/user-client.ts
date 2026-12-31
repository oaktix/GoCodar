/**
 * User Supabase Integration
 * PRD § 13 & § 14: Distinguishes platform Supabase from user's application Supabase.
 * Service role keys are never exposed to the client or raw AI prompts.
 */

export interface UserSupabaseCredentials {
  supabaseUrl: string;
  publishableKey: string;
  serviceRoleKey?: string; // Stored encrypted, used exclusively server-side
}

export interface UserSupabaseMetadata {
  connected: boolean;
  supabaseUrl: string;
  projectId: string;
  hasServiceRole: boolean;
}

/**
 * True when a key is a secret/service key. Secret keys (sb_secret_...) and legacy
 * service_role JWTs must never be entered in the browser or stored client-side.
 */
export function isSupabaseSecretKey(key: string): boolean {
  const k = key.trim();
  if (k.startsWith('sb_secret_')) return true;
  // Legacy JWT: decode the payload (no verification needed, we only read the role claim).
  if (k.split('.').length === 3) {
    try {
      const payload = JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return payload?.role === 'service_role';
    } catch {
      return false;
    }
  }
  return false;
}

/** True for keys that are safe to use in the browser (sb_publishable_... or a legacy anon JWT). */
export function isSupabasePublishableKey(key: string): boolean {
  const k = key.trim();
  if (k.startsWith('sb_publishable_')) return true;
  return !isSupabaseSecretKey(k) && k.split('.').length === 3;
}

/**
 * Extracts project ID from Supabase URL (e.g., https://xyz.supabase.co -> xyz)
 */
export function extractSupabaseProjectId(url: string): string {
  try {
    const parsed = new URL(url);
    const hostParts = parsed.hostname.split('.');
    return hostParts[0] || 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Formats user Supabase connection status as safe metadata for agent prompts.
 * PRD § 14: Never include raw credentials in agent prompts.
 */
export function formatSupabaseMetadataForAgent(creds: UserSupabaseCredentials | null): string {
  if (!creds || !creds.supabaseUrl) {
    return 'User Supabase: Not connected.';
  }

  const projectId = extractSupabaseProjectId(creds.supabaseUrl);
  return [
    `User Supabase Connected: Yes`,
    `Project ID: ${projectId}`,
    `URL: ${creds.supabaseUrl}`,
    `Service Role Available: ${creds.serviceRoleKey ? 'Yes (Server-Secured)' : 'No'}`,
  ].join('\n');
}

/**
 * Validates connectivity to user's Supabase project using standard REST health check.
 */
export async function validateUserSupabaseConnection(creds: UserSupabaseCredentials): Promise<{ valid: boolean; error?: string }> {
  try {
    const healthUrl = `${creds.supabaseUrl.replace(/\/$/, '')}/rest/v1/`;
    const res = await fetch(healthUrl, {
      headers: {
        apikey: creds.publishableKey,
        Authorization: `Bearer ${creds.publishableKey}`,
      },
    });

    if (!res.ok && res.status !== 404) {
      return { valid: false, error: `Supabase returned HTTP ${res.status}` };
    }

    return { valid: true };
  } catch (err: unknown) {
    return { valid: false, error: err instanceof Error ? err.message : 'Connection failed' };
  }
}
