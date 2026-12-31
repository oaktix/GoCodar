import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/agent/runs?limit=30  The signed-in user's runs, newest first. Powers the Activity screen. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const limit = Math.min(50, Math.max(1, Number.parseInt(req.nextUrl.searchParams.get('limit') ?? '30', 10) || 30));
  const { data, error } = await getPlatformAdminClient()
    .from('agent_run_logs')
    .select('id, status, mode, repo, base_branch, agent_branch, request_text, completion_summary, files_written, created_at')
    .eq('user_id', auth.id)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    return NextResponse.json({ data: null, error: { code: 'LOOKUP_FAILED', message: 'Could not load activity.' } }, { status: 500 });
  }
  return NextResponse.json({ data: { runs: data ?? [] }, error: null });
}
