import { getPlatformAdminClient } from '@/lib/supabase/platform-client';
import { encrypt, decrypt } from '@/lib/security/encryption';

export const VERIFICATION_JOBS_TABLE = 'verification_jobs';

export interface VerificationJob {
  id: string;
  run_log_id: string | null;
  repo: string;
  agent_branch: string;
  status: 'queued' | 'claimed' | 'passed' | 'failed' | 'error';
  github_token_encrypted: string | null;
  attempts: number;
}

function hasDb(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
}

/**
 * Queue a background build-verification job. The GitHub token is encrypted at
 * rest (PRD §63) so private repos can be cloned by the worker without storing
 * plaintext credentials.
 */
export async function enqueueVerificationJob(input: {
  repo: string;
  branch: string;
  token?: string;
  runLogId?: string | null;
}): Promise<string | null> {
  if (!hasDb()) return null;
  try {
    const { data, error } = await getPlatformAdminClient()
      .from(VERIFICATION_JOBS_TABLE)
      .insert({
        repo: input.repo,
        agent_branch: input.branch,
        run_log_id: input.runLogId || null,
        status: 'queued',
        github_token_encrypted: input.token ? encrypt(input.token) : null,
      })
      .select('id')
      .single();
    if (error) throw error;
    return data?.id || null;
  } catch (err) {
    console.warn('[VerificationQueue] enqueue failed:', err);
    return null;
  }
}

/**
 * Atomically claims the oldest queued job. The conditional update acts as the
 * lock: if two workers race, only one update matches and returns rows.
 *
 * Jobs stuck in `claimed` for over 10 minutes (worker died mid-run, e.g.
 * function timeout) are reclaimed so nothing is stranded.
 */
export async function claimNextVerificationJob(): Promise<VerificationJob | null> {
  if (!hasDb()) return null;
  try {
    const staleCutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: candidates, error: selectErr } = await getPlatformAdminClient()
      .from(VERIFICATION_JOBS_TABLE)
      .select('id, run_log_id, repo, agent_branch, status, github_token_encrypted, attempts')
      .or(`status.eq.queued,and(status.eq.claimed,claimed_at.lt.${staleCutoff})`)
      .order('created_at', { ascending: true })
      .limit(1);
    if (selectErr) throw selectErr;
    const candidate = candidates?.[0] as VerificationJob | undefined;
    if (!candidate) return null;

    const { data: claimed, error: claimErr } = await getPlatformAdminClient()
      .from(VERIFICATION_JOBS_TABLE)
      .update({ status: 'claimed', claimed_at: new Date().toISOString(), attempts: (candidate.attempts || 0) + 1 })
      .eq('id', candidate.id)
      .eq('status', candidate.status)
      .select('id, run_log_id, repo, agent_branch, status, github_token_encrypted, attempts');
    if (claimErr) throw claimErr;
    const row = claimed?.[0] as VerificationJob | undefined;
    return row || null;
  } catch (err) {
    console.warn('[VerificationQueue] claim failed:', err);
    return null;
  }
}

export function decryptJobToken(job: VerificationJob): string | undefined {
  if (!job.github_token_encrypted) return undefined;
  try {
    return decrypt(job.github_token_encrypted);
  } catch {
    console.warn('[VerificationQueue] token decrypt failed; continuing without token.');
    return undefined;
  }
}

export async function completeVerificationJob(
  id: string,
  result: { ok: boolean; stage: string; output?: string }
): Promise<void> {
  if (!hasDb()) return;
  try {
    await getPlatformAdminClient()
      .from(VERIFICATION_JOBS_TABLE)
      .update({
        status: result.ok ? 'passed' : 'failed',
        result_ok: result.ok,
        result_stage: result.stage,
        result_output: result.output?.slice(0, 8000),
        completed_at: new Date().toISOString(),
      })
      .eq('id', id);
  } catch (err) {
    console.warn('[VerificationQueue] complete failed:', err);
  }
}
