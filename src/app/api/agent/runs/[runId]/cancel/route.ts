import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/agent/runs/:runId/cancel
 * A queued run is cancelled immediately. A running run gets cancel_requested; the worker sees it on its
 * next heartbeat, stops the loop, and records the cancellation.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ runId: string }> }) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const { runId } = await ctx.params;
  if (!UUID_RE.test(runId)) {
    return NextResponse.json({ data: null, error: { code: 'INVALID_INPUT', message: 'Invalid run id.' } }, { status: 400 });
  }

  const db = getPlatformAdminClient();
  const { data: job } = await db
    .from('agent_jobs')
    .select('id, status')
    .eq('run_id', runId)
    .eq('user_id', auth.id)
    .maybeSingle();
  if (!job) {
    return NextResponse.json({ data: null, error: { code: 'NOT_FOUND', message: 'Run not found.' } }, { status: 404 });
  }
  if (job.status === 'done' || job.status === 'failed' || job.status === 'cancelled') {
    return NextResponse.json({ data: { status: job.status }, error: null });
  }

  if (job.status === 'queued') {
    await db
      .from('agent_jobs')
      .update({ status: 'cancelled', cancel_requested: true, finished_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', job.id);
    await db.from('agent_run_logs').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', runId);
    return NextResponse.json({ data: { status: 'cancelled' }, error: null });
  }

  await db
    .from('agent_jobs')
    .update({ cancel_requested: true, updated_at: new Date().toISOString() })
    .eq('id', job.id);
  return NextResponse.json({ data: { status: 'cancelling' }, error: null });
}
