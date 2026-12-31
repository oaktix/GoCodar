import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Polling endpoint for background verification results.
 * GET /api/verification/status?runId=<agent_run_logs.id>
 */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const runId = req.nextUrl.searchParams.get('runId');
  if (!runId) {
    return NextResponse.json({ data: null, error: { code: 'INVALID_INPUT', message: 'runId is required.' } }, { status: 400 });
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({ data: { available: false, reason: 'no_db' }, error: null });
  }

  try {
    const { data, error } = await getPlatformAdminClient()
      .from('agent_run_logs')
      .select('id, status, verification_status, verification_output, agent_branch, completed_at')
      .eq('id', runId)
      .eq('user_id', auth.id)
      .single();
    if (error || !data) {
      return NextResponse.json({ data: null, error: { code: 'NOT_FOUND', message: 'Run not found.' } }, { status: 404 });
    }
    return NextResponse.json({
      data: {
        available: true,
        runId: data.id,
        status: data.status,
        verificationStatus: data.verification_status,
        // Trimmed so mobile clients never pull huge build logs.
        outputPreview: typeof data.verification_output === 'string' ? data.verification_output.slice(-1500) : null,
        agentBranch: data.agent_branch,
      },
      error: null,
    });
  } catch (err) {
    console.warn('[VerificationStatus] lookup failed:', err);
    return NextResponse.json({ data: null, error: { code: 'LOOKUP_FAILED', message: 'Could not read verification status.' } }, { status: 500 });
  }
}
