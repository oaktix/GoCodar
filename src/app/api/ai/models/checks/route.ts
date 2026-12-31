import { NextRequest, NextResponse } from 'next/server';
import { createHmac } from 'crypto';
import { requireUser } from '@/lib/auth/server';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';
import { probeModel, CheckResult } from '@/lib/ai/verify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PROVIDERS = ['openrouter', 'openai', 'anthropic', 'gemini'];
const FRESH_MS = 24 * 60 * 60 * 1000;
const MAX_PROBES_PER_REQUEST = 12;
const CONCURRENCY = 4;
const MODEL_ID_RE = /^[A-Za-z0-9._:/@+-]{1,200}$/;

/**
 * A fingerprint ties a check to one specific key without storing the key. Replacing the key changes
 * the fingerprint, so older results stop counting.
 */
function keyPrint(provider: string, apiKey: string): string | null {
  const secret = process.env.ENCRYPTION_KEY || '';
  if (secret.length < 32) return null;
  return createHmac('sha256', secret).update(`${provider}:${apiKey}`).digest('hex').slice(0, 32);
}

function keyFromRequest(req: NextRequest): string {
  return (req.headers.get('x-ai-key') || '').trim();
}

/** GET: stored check results for this key. Free: makes no provider calls. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const provider = (req.nextUrl.searchParams.get('provider') || '').toLowerCase();
  const apiKey = keyFromRequest(req);
  if (!PROVIDERS.includes(provider)) return badRequest('Unsupported provider.');
  const print = apiKey ? keyPrint(provider, apiKey) : null;
  if (!print) return NextResponse.json({ data: { provider, checks: [] }, error: null });

  const { data } = await getPlatformAdminClient()
    .from('ai_model_checks')
    .select('model_id, key_print, status, reason, checked_at')
    .eq('user_id', auth.id)
    .eq('provider', provider);

  const checks = (data ?? [])
    .filter((row) => row.key_print === print)
    .map((row) => ({
      model: row.model_id,
      status: row.status,
      reason: row.reason,
      checkedAt: row.checked_at,
      fresh: Date.now() - new Date(row.checked_at).getTime() < FRESH_MS,
    }));
  return NextResponse.json({ data: { provider, checks }, error: null });
}

/**
 * POST: run one-token checks for the given models (max 12). Fresh results are reused, so repeat taps
 * cost nothing. This is the only place provider calls happen for model availability, and it runs only
 * when the user opens the picker and asks for a check.
 */
export async function POST(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const body = (await req.json().catch(() => null)) as { provider?: unknown; models?: unknown } | null;
  const provider = typeof body?.provider === 'string' ? body.provider.toLowerCase() : '';
  if (!PROVIDERS.includes(provider)) return badRequest('Unsupported provider.');
  if (!Array.isArray(body?.models)) return badRequest('models must be a list.');
  const models = [...new Set(body.models.filter((m): m is string => typeof m === 'string' && MODEL_ID_RE.test(m)))].slice(
    0,
    MAX_PROBES_PER_REQUEST
  );
  if (models.length === 0) return badRequest('No valid model ids.');

  const apiKey = keyFromRequest(req);
  if (!apiKey || apiKey.length > 400) {
    return NextResponse.json({ data: null, error: { code: 'NOT_CONNECTED', message: 'Add your key before checking models.' } }, { status: 401 });
  }
  const print = keyPrint(provider, apiKey);
  if (!print) {
    return NextResponse.json(
      { data: null, error: { code: 'INTERNAL_ERROR', message: 'Model checks are unavailable: the server encryption key is not configured.' } },
      { status: 503 }
    );
  }

  const db = getPlatformAdminClient();
  const { data: existing } = await db
    .from('ai_model_checks')
    .select('model_id, key_print, status, reason, checked_at')
    .eq('user_id', auth.id)
    .eq('provider', provider)
    .in('model_id', models);

  const now = Date.now();
  const fresh = new Map<string, CheckResult & { checkedAt: string }>();
  for (const row of existing ?? []) {
    if (row.key_print === print && now - new Date(row.checked_at).getTime() < FRESH_MS) {
      fresh.set(row.model_id, { status: row.status, reason: row.reason ?? '', checkedAt: row.checked_at });
    }
  }

  const toProbe = models.filter((m) => !fresh.has(m));
  const probed: Array<{ model: string } & CheckResult & { checkedAt: string }> = [];

  // Small concurrency so one request cannot hammer the provider.
  for (let i = 0; i < toProbe.length; i += CONCURRENCY) {
    const batch = toProbe.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map((m) => probeModel(provider, apiKey, m).then((r) => ({ model: m, ...r }))));
    for (const r of results) {
      const checkedAt = new Date().toISOString();
      probed.push({ ...r, checkedAt });
      await db.from('ai_model_checks').upsert(
        {
          user_id: auth.id,
          provider,
          model_id: r.model,
          key_print: print,
          status: r.status,
          reason: r.reason.slice(0, 200),
          checked_at: checkedAt,
        },
        { onConflict: 'user_id,provider,model_id' }
      );
    }
  }

  const results = [
    ...[...fresh.entries()].map(([model, r]) => ({ model, status: r.status, reason: r.reason, checkedAt: r.checkedAt, cached: true })),
    ...probed.map((r) => ({ model: r.model, status: r.status, reason: r.reason, checkedAt: r.checkedAt, cached: false })),
  ];
  return NextResponse.json({ data: { provider, results }, error: null });
}

function badRequest(message: string) {
  return NextResponse.json({ data: null, error: { code: 'INVALID_INPUT', message } }, { status: 400 });
}
