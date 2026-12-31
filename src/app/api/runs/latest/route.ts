import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/runs/latest?repo=owner/name
 * Most recent agent run for a repository - powers the Changes review screen
 * (branch to merge, verification status, summary).
 */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const repo = req.nextUrl.searchParams.get('repo');
  if (!repo) {
    return NextResponse.json({ data: null, error: { code: 'INVALID_INPUT', message: 'repo is required.' } }, { status: 400 });
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({ data: null, error: { code: 'NOT_FOUND', message: 'Run history is not configured (no database).' } }, { status: 404 });
  }

  try {
    const { data, error } = await getPlatformAdminClient()
      .from('agent_run_logs')
      .select('id, mode, status, repo, base_branch, agent_branch, request_text, completion_summary, files_written, verification_status, created_at')
      .eq('repo', repo)
      .eq('user_id', auth.id)
      .order('created_at', { ascending: false })
      .limit(1);
    if (error) throw error;

    const run = data?.[0];
    if (!run) {
      return NextResponse.json({ data: null, error: { code: 'NOT_FOUND', message: 'No runs recorded for this repository yet.' } }, { status: 404 });
    }
    return NextResponse.json({ data: run, error: null });
  } catch (err) {
    console.warn('[RunsLatest] lookup failed:', err);
    return NextResponse.json({ data: null, error: { code: 'LOOKUP_FAILED', message: 'Could not read run history.' } }, { status: 500 });
  }
}
