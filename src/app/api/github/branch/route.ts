import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PROTECTED_BRANCHES = new Set(['main', 'master', 'develop', 'production']);

/**
 * DELETE /api/github/branch?repo=owner/name&branch=agent/r-xxx
 * Discards an agent run branch (PRD §71 "Reject" action). Refuses to delete
 * user-facing branches.
 */
export async function DELETE(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const sp = req.nextUrl.searchParams;
  const repo = sp.get('repo');
  const branch = sp.get('branch');
  const token = req.headers.get('x-github-token') || undefined;

  if (!repo || !branch) {
    return NextResponse.json(
      { data: null, error: { code: 'INVALID_INPUT', message: 'repo and branch are required.' } },
      { status: 400 }
    );
  }
  if (!token) {
    return NextResponse.json({ data: null, error: { code: 'GIT_AUTH_ERROR', message: 'Missing GitHub token.' } }, { status: 401 });
  }
  if (PROTECTED_BRANCHES.has(branch.toLowerCase())) {
    return NextResponse.json(
      { data: null, error: { code: 'PERMISSION_DENIED', message: `Refusing to discard protected branch ${branch}.` } },
      { status: 403 }
    );
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
      method: 'DELETE',
      headers: {
        Accept: 'application/vnd.github.v3+json',
        Authorization: `Bearer ${token}`,
      },
    });

    if (res.status === 204) {
      return NextResponse.json({ data: { deleted: true, branch }, error: null });
    }
    if (res.status === 422) {
      return NextResponse.json(
        { data: null, error: { code: 'NOT_FOUND', message: `Branch ${branch} does not exist (already discarded?).` } },
        { status: 404 }
      );
    }
    const text = await res.text();
    const code = res.status === 401 ? 'GIT_AUTH_ERROR' : res.status === 403 ? 'PERMISSION_DENIED' : 'GIT_OPERATION_FAILED';
    return NextResponse.json(
      { data: null, error: { code, message: `Branch deletion failed (${res.status}).`, details: text.slice(0, 500) } },
      { status: res.status }
    );
  } catch (err) {
    return NextResponse.json(
      { data: null, error: { code: 'CONNECTION_FAILED', message: String((err as Error).message || err) } },
      { status: 502 }
    );
  }
}
