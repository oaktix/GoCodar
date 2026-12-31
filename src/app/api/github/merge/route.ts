import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/github/merge
 * Body: { repo, base, head, commitMessage? }
 * Merges the agent branch into the user's branch (PRD §71 approval action).
 * HTTP 409 from GitHub maps to PRD §73's "REPOSITORY CHANGED" state.
 */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  let body: { repo?: string; base?: string; head?: string; commitMessage?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ data: null, error: { code: 'INVALID_INPUT', message: 'Invalid JSON body.' } }, { status: 400 });
  }

  const { repo, base, head, commitMessage } = body;
  const token = req.headers.get('x-github-token') || undefined;

  if (!repo || !base || !head) {
    return NextResponse.json(
      { data: null, error: { code: 'INVALID_INPUT', message: 'repo, base and head are required.' } },
      { status: 400 }
    );
  }
  if (!token) {
    return NextResponse.json(
      { data: null, error: { code: 'GIT_AUTH_ERROR', message: 'Missing GitHub token.' } },
      { status: 401 }
    );
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/merges`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github.v3+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        base,
        head,
        commit_message: commitMessage || `Merge ${head} into ${base}`,
      }),
    });

    if (res.status === 201) {
      const data = await res.json();
      return NextResponse.json({
        data: { merged: true, sha: data.sha, message: `Merged ${head} into ${base}.` },
        error: null,
      });
    }
    if (res.status === 204) {
      return NextResponse.json({
        data: { merged: false, alreadyUpToDate: true, message: `${head} is already merged or has nothing new for ${base}.` },
        error: null,
      });
    }
    if (res.status === 409) {
      return NextResponse.json(
        {
          data: null,
          error: {
            code: 'GIT_CONFLICT',
            title: 'REPOSITORY CHANGED',
            message: 'The remote branch changed since this task started. Review changes, rebase, or restart the task.',
            actions: ['review_changes', 'rebase', 'restart_task'],
          },
        },
        { status: 409 }
      );
    }

    const text = await res.text();
    const code = res.status === 401 ? 'GIT_AUTH_ERROR' : res.status === 403 ? 'PERMISSION_DENIED' : 'GIT_MERGE_FAILED';
    return NextResponse.json(
      { data: null, error: { code, message: `GitHub merge failed (${res.status}).`, details: text.slice(0, 500) } },
      { status: res.status }
    );
  } catch (err) {
    return NextResponse.json(
      { data: null, error: { code: 'CONNECTION_FAILED', message: String((err as Error).message || err) } },
      { status: 502 }
    );
  }
}
