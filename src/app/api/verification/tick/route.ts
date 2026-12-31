import { NextRequest, NextResponse } from 'next/server';
import { verifyProjectBuild, vrStageLabel } from '@/lib/sandbox/project-verifier';
import {
  claimNextVerificationJob,
  completeVerificationJob,
  decryptJobToken,
} from '@/lib/sandbox/verification-queue';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';

export const runtime = 'nodejs';
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/**
 * Background verification worker. Processes ONE queued verification job per
 * invocation so long installs never compete with the agent stream's request
 * budget.
 *
 * Triggers:
 *  - Dedicated worker host (Railway/Fly) or Vercel Cron on a schedule
 *    (Vercel Cron automatically sends `Authorization: Bearer $CRON_SECRET`).
 *  - The client fires it once after a run finishes when no secret is configured
 *    (dev / simple deployments).
 *
 * Auth: requires `Authorization: Bearer <GOCODAR_WORKER_SECRET>`. Fails closed: if the secret
 * is not configured, nothing runs. Browsers never call this endpoint.
 */
function isAuthorized(req: NextRequest): boolean {
  const expected = process.env.GOCODAR_WORKER_SECRET || process.env.CRON_SECRET || '';
  if (expected.length < 16) return false;
  const header = req.headers.get('authorization') || '';
  return header === `Bearer ${expected}`;
}

async function processTick(): Promise<NextResponse> {
  const job = await claimNextVerificationJob();
  if (!job) {
    return NextResponse.json({ data: { processed: false, message: 'No queued verification jobs.' }, error: null });
  }

  const token = decryptJobToken(job);
  const result = await verifyProjectBuild(job.repo, job.agent_branch, token);

  await completeVerificationJob(job.id, { ok: result.ok, stage: result.stage, output: result.output });

  if (job.run_log_id && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      await getPlatformAdminClient()
        .from('agent_run_logs')
        .update({
          verification_status: result.ok ? 'passed' : `failed_${result.stage}`,
          verification_output: result.output?.slice(0, 8000),
          updated_at: new Date().toISOString(),
        })
        .eq('id', job.run_log_id);
    } catch (err) {
      console.warn('[VerifyTick] run log update failed:', err);
    }
  }

  return NextResponse.json({
    data: {
      processed: true,
      jobId: job.id,
      repo: job.repo,
      branch: job.agent_branch,
      ok: result.ok,
      stage: result.stage,
      summary: result.ok ? 'Build passed.' : `Build failed during ${vrStageLabel(result.stage)}.`,
    },
    error: null,
  });
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ data: null, error: { code: 'PERMISSION_DENIED', message: 'Invalid worker credentials.' } }, { status: 401 });
  }
  return processTick();
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ data: null, error: { code: 'PERMISSION_DENIED', message: 'Invalid worker credentials.' } }, { status: 401 });
  }
  return processTick();
}
