import { NextRequest, NextResponse } from 'next/server';
import { runCommand } from '@/lib/sandbox/runner';
import { runBuildFixLoop } from '@/lib/sandbox/build-fix-loop';
import { buildError } from '@/lib/errors';
import path from 'path';

// POST /api/sandbox/execute
// Body: { workspacePath, command?, buildCommand?, testCommand?, provider, apiKey, model, mode }
// mode: "single" | "build-fix-loop"

const ALLOWED_BASE = process.env.WORKSPACES_BASE_PATH || '/var/workspaces';

function guardPath(p: string): string | null {
  const resolved = path.resolve(p);
  if (!resolved.startsWith(path.resolve(/*turbopackIgnore: true*/ ALLOWED_BASE))) return null;
  return resolved;
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      buildError('SANDBOX_FAILURE', 'Invalid JSON body.'),
      { status: 400 },
    );
  }

  const {
    workspacePath,
    command,
    buildCommand,
    testCommand,
    lintCommand,
    provider,
    apiKey,
    model,
    mode = 'single',
    maxIterations,
  } = body as Record<string, string>;

  if (!workspacePath) {
    return NextResponse.json(
      buildError('SANDBOX_FAILURE', 'workspacePath is required.'),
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

  // ── Single command mode ───────────────────────────────────────────────────
  if (mode === 'single') {
    if (!command) {
      return NextResponse.json(
        buildError('SANDBOX_FAILURE', 'command is required for mode=single.'),
        { status: 400 },
      );
    }
    const result = await runCommand(command, { cwd: safePath });
    return NextResponse.json({
      mode: 'single',
      result,
      success: result.exitCode === 0,
    });
  }

  // ── Build-fix loop mode ───────────────────────────────────────────────────
  if (mode === 'build-fix-loop') {
    if (!buildCommand) {
      return NextResponse.json(
        buildError('SANDBOX_FAILURE', 'buildCommand is required for mode=build-fix-loop.'),
        { status: 400 },
      );
    }
    if (!provider || !apiKey || !model) {
      return NextResponse.json(
        buildError('PROVIDER_AUTH_ERROR', 'provider, apiKey and model are required for build-fix-loop.'),
        { status: 400 },
      );
    }

    const loopResult = await runBuildFixLoop({
      workspacePath: safePath,
      buildCommand,
      testCommand: testCommand || undefined,
      lintCommand: lintCommand || undefined,
      maxIterations: maxIterations ? parseInt(maxIterations, 10) : 10,
      provider,
      apiKey,
      model,
    });

    return NextResponse.json({
      mode: 'build-fix-loop',
      ...loopResult,
    });
  }

  return NextResponse.json(
    buildError('SANDBOX_FAILURE', `Unknown mode: ${mode}. Expected "single" or "build-fix-loop".`),
    { status: 400 },
  );
}
