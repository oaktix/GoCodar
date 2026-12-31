import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const TERMINAL_STATUSES = ['completed', 'completed_verification_failed', 'turn_limit_reached', 'failed', 'cancelled'];

/**
 * GET /api/agent/runs/:runId/events?after=<seq>
 * Returns events after the given sequence number, plus the run's current status. The browser polls
 * this, so it can close, sleep, or reconnect and continue from the last seq it saw.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ runId: string }> }) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const { runId } = await ctx.params;
  if (!UUID_RE.test(runId)) {
    return NextResponse.json({ data: null, error: { code: 'INVALID_INPUT', message: 'Invalid run id.' } }, { status: 400 });
  }
  const after = Math.max(0, Number.parseInt(req.nextUrl.searchParams.get('after') ?? '0', 10) || 0);

  const db = getPlatformAdminClient();
  const { data: run } = await db
    .from('agent_run_logs')
    .select('id, status, agent_branch, completion_summary, error_message')
    .eq('id', runId)
    .eq('user_id', auth.id)
    .maybeSingle();
  if (!run) {
    return NextResponse.json({ data: null, error: { code: 'NOT_FOUND', message: 'Run not found.' } }, { status: 404 });
  }

  const { data: rows, error } = await db
    .from('agent_run_events')
    .select('seq, type, data')
    .eq('run_id', runId)
    .gt('seq', after)
    .order('seq', { ascending: true })
    .limit(300);
  if (error) {
    return NextResponse.json({ data: null, error: { code: 'LOOKUP_FAILED', message: 'Could not read run events.' } }, { status: 500 });
  }

  // Terminal means the worker has finished WRITING events (job status), not just the model run ending.
  const { data: job } = await db.from('agent_jobs').select('status').eq('run_id', runId).maybeSingle();
  const jobTerminal = job ? ['done', 'failed', 'cancelled'].includes(job.status) : TERMINAL_STATUSES.includes(run.status);

  const events = (rows ?? []).map((r) => ({ ...(r.data as object), type: r.type, seq: r.seq }));
  return NextResponse.json({
    data: {
      runId,
      status: run.status,
      terminal: jobTerminal,
      agentBranch: run.agent_branch,
      events,
      lastSeq: events.length ? events[events.length - 1].seq : after,
    },
    error: null,
  });
}
