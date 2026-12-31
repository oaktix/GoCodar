import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import { gitStatus, createBranch, commit, push, getDiff, getLog, revert } from '@/lib/tools/git';
import { buildError } from '@/lib/errors';
import path from 'path';

const ALLOWED_BASE = process.env.WORKSPACES_BASE_PATH || '/var/workspaces';

function guardPath(p: string): string | null {
  // Separator-aware: '/ws-evil' must not pass as inside '/ws'.
  const base = path.resolve(/*turbopackIgnore: true*/ ALLOWED_BASE);
  const resolved = path.resolve(p);
  if (resolved !== base && !resolved.startsWith(base + path.sep)) return null;
  return resolved;
}

// POST /api/git
// Body: { workspacePath, operation, ...operationArgs }
// Operations: status | branch | commit | push | diff | log | revert
//
// NOTE: "push" is approval_required per PRD § 30.
// The `approvalToken` field must be present and valid for push operations.
// In production this should be a CSRF-safe token verified server-side.

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(buildError('GIT_PUSH_FAILED', 'Invalid JSON body.'), { status: 400 });
  }

  const { workspacePath, operation } = body as Record<string, string>;

  if (!workspacePath || !operation) {
    return NextResponse.json(
      buildError('GIT_PUSH_FAILED', 'workspacePath and operation are required.'),
      { status: 400 },
    );
  }

  const safePath = guardPath(workspacePath);
  if (!safePath) {
    return NextResponse.json(
      buildError('PERMISSION_DENIED', 'workspacePath is outside the allowed workspace root.'),
      { status: 403 },
    );
  }

  switch (operation) {
    // ── git status ────────────────────────────────────────────────────────────
    case 'status': {
      const result = await gitStatus(safePath);
      return NextResponse.json({ operation, result });
    }

    // ── create branch ─────────────────────────────────────────────────────────
    case 'branch': {
      const { branchName } = body as { branchName: string };
      if (!branchName) {
        return NextResponse.json(
          buildError('GIT_PUSH_FAILED', 'branchName is required for operation=branch.'),
          { status: 400 },
        );
      }
      const result = await createBranch(safePath, branchName);
      return NextResponse.json({ operation, result });
    }

    // ── commit ────────────────────────────────────────────────────────────────
    case 'commit': {
      const { message, stageAll = true } = body as { message: string; stageAll?: boolean };
      if (!message) {
        return NextResponse.json(
          buildError('GIT_PUSH_FAILED', 'message is required for operation=commit.'),
          { status: 400 },
        );
      }
      const result = await commit(safePath, message, Boolean(stageAll));
      return NextResponse.json({ operation, result });
    }

    // ── push (approval_required) ──────────────────────────────────────────────
    case 'push': {
      const { approvalToken, remote = 'origin' } = body as { approvalToken?: string; remote?: string };
      // In production: verify approvalToken against a server-side session token.
      if (!approvalToken) {
        return NextResponse.json(
          buildError('PERMISSION_DENIED', 'Push requires explicit user approval (approvalToken missing).'),
          { status: 403 },
        );
      }
      const result = await push(safePath, remote as string);
      if (!result.success) {
        return NextResponse.json(
          buildError('GIT_PUSH_FAILED', result.error ?? 'Push failed.'),
          { status: 500 },
        );
      }
      return NextResponse.json({ operation, result });
    }

    // ── diff ──────────────────────────────────────────────────────────────────
    case 'diff': {
      const { staged = false } = body as { staged?: boolean };
      const result = await getDiff(safePath, Boolean(staged));
      return NextResponse.json({ operation, result });
    }

    // ── log ───────────────────────────────────────────────────────────────────
    case 'log': {
      const { maxCount = 20 } = body as { maxCount?: number };
      const result = await getLog(safePath, Number(maxCount));
      return NextResponse.json({ operation, result });
    }

    // ── revert ────────────────────────────────────────────────────────────────
    case 'revert': {
      const { commitHash } = body as { commitHash: string };
      if (!commitHash) {
        return NextResponse.json(
          buildError('GIT_PUSH_FAILED', 'commitHash is required for operation=revert.'),
          { status: 400 },
        );
      }
      const result = await revert(safePath, commitHash);
      return NextResponse.json({ operation, result });
    }

    default:
      return NextResponse.json(
        buildError('PERMISSION_DENIED', `Unknown operation: ${operation}.`),
        { status: 400 },
      );
  }
}
