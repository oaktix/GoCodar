import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import { encrypt } from '@/lib/security/encryption';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';
import { parsePlanInput } from '@/lib/agent/plan';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/agent/stream
 * Queues an agent run for the Render worker and returns its id immediately. The loop itself does not
 * run in this request (Vercel's request limit is far shorter than a real run). The UI then reads
 * progress from /api/agent/runs/:runId/events.
 *
 * Secrets (the user's AI key and GitHub token) are encrypted before they reach the database, and the
 * worker decrypts them only in memory for the duration of the run.
 */

const PROVIDERS = ['openrouter', 'openai', 'anthropic', 'gemini'];
const MAX_MESSAGES = 60;
const MAX_CONTENT_CHARS = 20_000;
const MAX_PAYLOAD_CHARS = 200_000;
const REPO_RE = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;

function badRequest(message: string) {
  return NextResponse.json({ data: null, error: { code: 'INVALID_INPUT', message } }, { status: 400 });
}

function safeBranch(name: unknown): string | null {
  if (typeof name !== 'string' || name.length === 0 || name.length > 120) return null;
  if (!/^[A-Za-z0-9._/-]+$/.test(name) || name.includes('..') || name.startsWith('/')) return null;
  return name;
}

export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return badRequest('Invalid request body.');

  const provider = typeof body.provider === 'string' ? body.provider : 'openrouter';
  if (!PROVIDERS.includes(provider)) return badRequest('Unsupported AI provider.');

  const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  if (!apiKey || apiKey.length > 400) {
    return NextResponse.json(
      { data: null, error: { code: 'NOT_CONNECTED', message: 'No AI key is connected. Add your provider key in Settings to run the agent.' } },
      { status: 401 }
    );
  }

  const repo = typeof body.repo === 'string' && body.repo.length > 0 ? body.repo : undefined;
  if (repo && !REPO_RE.test(repo)) return badRequest('Repository must look like owner/name.');

  const branch = safeBranch(body.branch ?? 'main');
  if (!branch) return badRequest('Branch name is not valid.');

  const githubToken = typeof body.githubToken === 'string' && body.githubToken.length <= 400 ? body.githubToken : undefined;
  const model = typeof body.model === 'string' ? body.model.slice(0, 200) : undefined;

  if (!Array.isArray(body.messages)) return badRequest('messages must be an array.');
  const messages = body.messages
    .filter((m): m is { role: string; content: string } => {
      const x = m as { role?: unknown; content?: unknown };
      return typeof x?.role === 'string' && typeof x?.content === 'string' && ['user', 'assistant', 'system'].includes(x.role);
    })
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CONTENT_CHARS) }));
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  if (!lastUser.trim()) return badRequest('Send a message to start the agent.');

  // Sent only when the user approved a plan. It is the only thing that lets the agent write.
  const approvedPlan = body.approvedPlan === undefined || body.approvedPlan === null ? undefined : parsePlanInput(body.approvedPlan);
  if (body.approvedPlan !== undefined && body.approvedPlan !== null && !approvedPlan) {
    return badRequest('The approved plan is not valid.');
  }

  const payload = { messages, provider, model, approvedPlan, repo, branch, githubUsername: auth.githubUsername };
  const payloadJson = JSON.stringify(payload);
  if (payloadJson.length > MAX_PAYLOAD_CHARS) return badRequest('This conversation is too long to send. Start a new one.');

  let secrets: string;
  try {
    secrets = encrypt(JSON.stringify({ apiKey, githubToken }));
  } catch {
    // ENCRYPTION_KEY is missing or too short. Never queue a run that cannot be protected.
    return NextResponse.json(
      { data: null, error: { code: 'INTERNAL_ERROR', message: 'Agent runs are not available: the server encryption key is not configured.' } },
      { status: 503 }
    );
  }

  const db = getPlatformAdminClient();
  const { data: run, error: runErr } = await db
    .from('agent_run_logs')
    .insert({
      user_id: auth.id,
      provider,
      model: model ?? null,
      // Legacy column, kept so older run history still reads. 'build' = the run executes an approved plan.
      mode: approvedPlan ? 'build' : 'plan',
      repo: repo ?? null,
      base_branch: branch,
      request_text: lastUser.slice(0, 4000),
      status: 'queued',
    })
    .select('id')
    .single();
  if (runErr || !run) {
    return NextResponse.json({ data: null, error: { code: 'INTERNAL_ERROR', message: 'Could not start the run.' } }, { status: 500 });
  }

  const { error: jobErr } = await db.from('agent_jobs').insert({
    run_id: run.id,
    user_id: auth.id,
    payload,
    secrets_encrypted: secrets,
  });
  if (jobErr) {
    await db.from('agent_run_logs').delete().eq('id', run.id);
    return NextResponse.json({ data: null, error: { code: 'INTERNAL_ERROR', message: 'Could not queue the run.' } }, { status: 500 });
  }

  return NextResponse.json({ data: { runId: run.id, status: 'queued' }, error: null }, { status: 202 });
}
