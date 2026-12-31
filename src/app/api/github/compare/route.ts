import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CompareFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
}

const MAX_PATCH_CHARS = 8000;

/**
 * GET /api/github/compare?repo=owner/name&base=main&head=agent/r-xxx
 * Proxy over GitHub's compare API. Powers the Changes review screen without
 * cloning anything client-side.
 */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const sp = req.nextUrl.searchParams;
  const repo = sp.get('repo');
  const base = sp.get('base');
  const head = sp.get('head');
  const token = req.headers.get('x-github-token') || undefined;

  if (!repo || !base || !head) {
    return NextResponse.json(
      { data: null, error: { code: 'INVALID_INPUT', message: 'repo, base and head are required.' } },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}?per_page=100`,
      {
        headers: {
          Accept: 'application/vnd.github.v3+json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      }
    );

    if (!res.ok) {
      const text = await res.text();
      const code = res.status === 404 ? 'NOT_FOUND' : res.status === 401 ? 'GIT_AUTH_ERROR' : 'CONNECTION_FAILED';
      return NextResponse.json(
        { data: null, error: { code, message: `GitHub compare failed (${res.status}).`, details: text.slice(0, 500) } },
        { status: res.status }
      );
    }

    const raw = await res.json();
    interface RawCompareFile {
      filename: string;
      status: string;
      additions?: number;
      deletions?: number;
      changes?: number;
      patch?: string;
    }
    const files: CompareFile[] = ((raw.files || []) as RawCompareFile[]).map((f) => ({
      filename: f.filename,
      status: f.status,
      additions: f.additions || 0,
      deletions: f.deletions || 0,
      changes: f.changes || 0,
      // Large patches are truncated; the full file is viewable in the editor.
      patch: typeof f.patch === 'string' && f.patch.length > MAX_PATCH_CHARS ? f.patch.slice(0, MAX_PATCH_CHARS) + '\n... [truncated]' : f.patch,
    }));

    return NextResponse.json({
      data: {
        aheadBy: raw.ahead_by ?? 0,
        behindBy: raw.behind_by ?? 0,
        totalCommits: raw.total_commits ?? 0,
        mergeBaseSha: raw.merge_base_commit?.sha,
        headSha: raw.sha,
        files,
        summary: {
          filesChanged: files.length,
          additions: files.reduce((s, f) => s + f.additions, 0),
          deletions: files.reduce((s, f) => s + f.deletions, 0),
        },
      },
      error: null,
    });
  } catch (err) {
    return NextResponse.json(
      { data: null, error: { code: 'CONNECTION_FAILED', message: String((err as Error).message || err) } },
      { status: 502 }
    );
  }
}
