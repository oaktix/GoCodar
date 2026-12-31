import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * In-memory fallback cache for development or when running without Supabase.
 * Shared across invocations in the Node process.
 */
declare global {
  // eslint-disable-next-line no-var
  var __gocodar_run_cache: Map<string, any> | undefined;
}

if (!globalThis.__gocodar_run_cache) {
  globalThis.__gocodar_run_cache = new Map<string, any>();
}

export function recordRunInMemory(runId: string, data: any) {
  const existing = globalThis.__gocodar_run_cache?.get(runId) || {};
  globalThis.__gocodar_run_cache?.set(runId, {
    ...existing,
    ...data,
    updated_at: Date.now(),
  });
}

/**
 * GET /api/runs/status?runId=xxx
 * Allows clients to query run state when reconnecting after mobile sleep / visibility change.
 */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const runId = req.nextUrl.searchParams.get('runId');
  if (!runId) {
    return NextResponse.json(
      { data: null, error: { code: 'INVALID_INPUT', message: 'runId query parameter is required.' } },
      { status: 400 }
    );
  }

  // 1. Try fetching from Supabase if configured
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const { data, error } = await getPlatformAdminClient()
        .from('agent_run_logs')
        .select('id, mode, status, repo, base_branch, agent_branch, request_text, completion_summary, files_written, verification_status, rounds, created_at')
        .eq('id', runId)
        .eq('user_id', auth.id)
        .maybeSingle();

      if (!error && data) {
        return NextResponse.json({
          data: {
            id: data.id,
            status: data.status,
            mode: data.mode,
            repo: data.repo,
            base_branch: data.base_branch,
            agent_branch: data.agent_branch,
            files_written: data.files_written ?? 0,
            verification_status: data.verification_status,
            completion_summary: data.completion_summary,
            rounds: data.rounds ?? 0,
            created_at: data.created_at,
          },
          error: null,
        });
      }
    } catch (err) {
      console.warn('[RunStatus] Supabase query failed:', err);
    }
  }

  // 2. Fallback to in-memory run cache
  const cached = globalThis.__gocodar_run_cache?.get(runId);
  if (cached && cached.user_id === auth.id) {
    return NextResponse.json({
      data: cached,
      error: null,
    });
  }

  return NextResponse.json(
    { data: null, error: { code: 'NOT_FOUND', message: 'Run not found or expired.' } },
    { status: 404 }
  );
}
