import { NextRequest, NextResponse } from 'next/server';
import { readProjectMemory, buildMemoryContext, MEMORY_FILES, MemoryFileName } from '@/lib/memory/reader';
import { writeMemoryFile, initMemoryFiles } from '@/lib/memory/writer';
import { buildError } from '@/lib/errors';
import path from 'path';

const ALLOWED_BASE = process.env.WORKSPACES_BASE_PATH || '/var/workspaces';

function guardPath(p: string): string | null {
  const resolved = path.resolve(p);
  if (!resolved.startsWith(path.resolve(/*turbopackIgnore: true*/ ALLOWED_BASE))) return null;
  return resolved;
}

// GET /api/memory?workspacePath=...&file=MEMORY.md
// Returns all memory files (summary) or a single file's content
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const workspacePath = searchParams.get('workspacePath');
  const file = searchParams.get('file') as MemoryFileName | null;

  if (!workspacePath) {
    return NextResponse.json(
      buildError('SANDBOX_FAILURE', 'workspacePath query param is required.'),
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

  if (file) {
    // Single file request
    if (!(MEMORY_FILES as readonly string[]).includes(file)) {
      return NextResponse.json(
        buildError('SANDBOX_FAILURE', `Unknown memory file: ${file}. Allowed: ${MEMORY_FILES.join(', ')}`),
        { status: 400 },
      );
    }
    const memory = readProjectMemory(safePath);
    const found = memory.files.find((f) => f.name === file);
    return NextResponse.json({
      file,
      exists: found?.exists ?? false,
      content: found?.content ?? '',
    });
  }

  // All files request
  const memory = readProjectMemory(safePath);
  // Return only metadata + first 500 chars for each file (not full content) to keep response lean
  const files = memory.files.map((f) => ({
    name: f.name,
    exists: f.exists,
    preview: f.content.slice(0, 500),
  }));

  return NextResponse.json({ files, contextSummary: buildMemoryContext(safePath).slice(0, 2000) });
}

// PATCH /api/memory
// Body: { workspacePath, file, content, append? }
// Writes or appends to a named memory file (with secret scanning gate)
export async function PATCH(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(buildError('SANDBOX_FAILURE', 'Invalid JSON body.'), { status: 400 });
  }

  const { workspacePath, file, content, append = false } = body as {
    workspacePath: string;
    file: string;
    content: string;
    append?: boolean;
  };

  if (!workspacePath || !file || content === undefined) {
    return NextResponse.json(
      buildError('SANDBOX_FAILURE', 'workspacePath, file, and content are required.'),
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

  const result = writeMemoryFile(safePath, file, content, { append: Boolean(append) });
  if (!result.success) {
    // Determine appropriate error code
    const code = result.error?.startsWith('SECRET_DETECTED') ? 'SECRET_DETECTED' : 'SANDBOX_FAILURE';
    return NextResponse.json(buildError(code, result.error ?? 'Write failed.'), { status: 422 });
  }

  return NextResponse.json({ success: true, filePath: result.filePath });
}

// POST /api/memory/init
// Initialises all .agent/ memory files with blank templates
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(buildError('SANDBOX_FAILURE', 'Invalid JSON body.'), { status: 400 });
  }

  const { workspacePath } = body as { workspacePath: string };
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

  try {
    initMemoryFiles(safePath);
    return NextResponse.json({ success: true, message: '.agent/ memory files initialised.' });
  } catch (err: any) {
    return NextResponse.json(
      buildError('SANDBOX_FAILURE', `Failed to initialise memory: ${err.message}`),
      { status: 500 },
    );
  }
}
