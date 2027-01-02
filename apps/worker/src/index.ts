// GoCodar worker (Render web service).
//
// Two jobs in one process:
//  1. Job loop: claims queued agent runs from Supabase (claim_agent_job), runs the same agent engine the
//     app uses (src/lib/agent/engine.ts), and writes every progress event to agent_run_events.
//     A lease is renewed while a run is active. If the process dies, the lease expires and another
//     worker restarts the run (up to agent_jobs.max_attempts).
//  2. HTTP: GET /health is the public keep-alive target for cron-job.org (no database call).
//     GET /internal/status needs the bearer secret and checks the database connection.

import http from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import os from 'node:os';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { runAgent } from '@/lib/agent/engine';
import { isIntent } from '@/lib/agent/intent';
import { decrypt } from '@/lib/security/encryption';

const PORT = Number(process.env.PORT) || 10000;
const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
const SUPABASE_SECRET_KEY = (process.env.SUPABASE_SECRET_KEY || '').trim();
const WORKER_SECRET = process.env.GOCODAR_WORKER_SECRET || '';
const WORKER_ID = `${os.hostname()}-${process.pid}`;
const LEASE_SECONDS = 90;
const HEARTBEAT_MS = 20_000;
const POLL_MS = 2_000;
const STARTED_AT = Date.now();

type Json = Record<string, unknown>;

function log(level: 'info' | 'warn' | 'error', message: string, extra: Json = {}) {
  // Single-line JSON logs. Never log keys, tokens, prompts, or secret blobs.
  console.log(JSON.stringify({ level, message, time: new Date().toISOString(), worker: WORKER_ID, ...extra }));
}

// ---------- Database (lazy: a missing variable must never crash the process at import) ----------

let db: SupabaseClient | null = null;
let dbProblem: string | null = null;

function configProblem(): string | null {
  if (!SUPABASE_URL) return 'NEXT_PUBLIC_SUPABASE_URL is not set on this service.';
  if (!/^https?:\/\//i.test(SUPABASE_URL)) return 'NEXT_PUBLIC_SUPABASE_URL must start with https://';
  if (!SUPABASE_SECRET_KEY) return 'SUPABASE_SECRET_KEY is not set on this service.';
  if (SUPABASE_SECRET_KEY.startsWith('sb_publishable_')) return 'SUPABASE_SECRET_KEY holds a publishable key.';
  return null;
}

function getDb(): SupabaseClient | null {
  if (db) return db;
  if (dbProblem) return null;
  const problem = configProblem();
  if (problem) {
    dbProblem = problem;
    log('error', 'database not configured', { problem });
    return null;
  }
  db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  return db;
}

// ---------- HTTP ----------

function safeEqualToken(header: string | undefined): boolean {
  if (!WORKER_SECRET || typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const token = header.slice(7);
  // Hash both sides so the comparison leaks neither content nor length.
  const a = createHash('sha256').update(token).digest();
  const b = createHash('sha256').update(WORKER_SECRET).digest();
  return token.length > 0 && timingSafeEqual(a, b);
}

function send(res: http.ServerResponse, status: number, body: Json) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function checkDatabase(): Promise<'ok' | 'error' | 'not_configured'> {
  const client = getDb();
  if (!client) return 'not_configured';
  try {
    // Bounded: an unreachable database must not hang the status check (or pile up cron requests).
    const query = client.from('agent_jobs').select('id', { count: 'exact', head: true });
    const timeout = new Promise<{ error: { code: string } }>((resolve) => setTimeout(() => resolve({ error: { code: 'timeout' } }), 5_000));
    const { error } = await Promise.race([query.then((r) => ({ error: r.error })), timeout]);
    if (error) {
      log('error', 'database check failed', { code: error.code ?? 'unknown' });
      return 'error';
    }
    return 'ok';
  } catch {
    return 'error';
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const isGet = req.method === 'GET' || req.method === 'HEAD';

  // Root: a readable answer for anyone who opens the URL in a browser.
  if (isGet && url.pathname === '/') {
    return send(res, 200, {
      service: 'gocodar-worker',
      status: 'ok',
      endpoints: ['/health', '/internal/status (requires bearer secret)'],
    });
  }

  // Keep-alive target for cron-job.org. Deliberately tiny: a 2-byte body, no details.
  if (isGet && url.pathname === '/health') {
    res.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Length': 2,
      'Cache-Control': 'no-store',
    });
    return res.end('ok');
  }

  if (isGet && url.pathname === '/internal/status') {
    if (!WORKER_SECRET) return send(res, 404, { error: 'not_found' });
    if (!safeEqualToken(req.headers.authorization)) return send(res, 401, { error: 'unauthorized' });
    const dbState = await checkDatabase();
    return send(res, dbState === 'ok' ? 200 : 503, {
      status: dbState === 'ok' ? 'ok' : 'degraded',
      service: 'gocodar-worker',
      // Render sets this to the deployed commit, so you can confirm the newest build is running.
      commit: (process.env.RENDER_GIT_COMMIT || 'unknown').slice(0, 7),
      db: dbState,
      problem: dbProblem ?? undefined,
      active_job: activeRunId ?? null,
      uptime_s: Math.round((Date.now() - STARTED_AT) / 1000),
    });
  }

  return send(res, 404, { error: 'not_found' });
});

// ---------- Job processing ----------

let activeRunId: string | null = null;
let stopping = false;

/** Supabase returns plain error objects, not Error instances. Read the message from either shape. */
function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) return String((err as { message: unknown }).message);
  return 'unknown';
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface ClaimedJob {
  id: string;
  run_id: string;
  user_id: string;
  payload: {
    messages: { role: string; content: string }[];
    provider: string;
    model?: string;
    mode?: string;
    intent?: string;
    repo?: string;
    branch?: string;
    githubUsername?: string | null;
  };
  secrets_encrypted: string;
  attempts: number;
}

/** Continue the event sequence after whatever a previous attempt already wrote. */
async function nextSeq(client: SupabaseClient, runId: string): Promise<number> {
  const { data } = await client
    .from('agent_run_events')
    .select('seq')
    .eq('run_id', runId)
    .order('seq', { ascending: false })
    .limit(1);
  return data && data.length > 0 ? Number(data[0].seq) + 1 : 1;
}

async function runJob(client: SupabaseClient, job: ClaimedJob): Promise<void> {
  activeRunId = job.run_id;
  const controller = new AbortController();
  const nowIso = () => new Date().toISOString();
  log('info', 'job claimed', { runId: job.run_id, attempt: job.attempts });

  await client.from('agent_run_logs').update({ status: 'running', updated_at: nowIso() }).eq('id', job.run_id);

  // Events are written in order by a single chain, so the UI always sees them in sequence.
  let seq = await nextSeq(client, job.run_id);
  let chain: Promise<unknown> = Promise.resolve();
  const emit = (event: object) => {
    const current = seq++;
    const type = String((event as { type?: unknown }).type ?? 'event');
    chain = chain.then(async () => {
      const { error } = await client
        .from('agent_run_events')
        .insert({ run_id: job.run_id, seq: current, type, data: event });
      if (error) log('warn', 'event write failed', { runId: job.run_id, seq: current, code: error.code ?? 'unknown' });
    });
  };

  // Heartbeat: renew the lease and pick up a cancel request.
  const heartbeat = setInterval(async () => {
    try {
      const { data, error } = await client
        .from('agent_jobs')
        .update({ lease_expires_at: new Date(Date.now() + LEASE_SECONDS * 1000).toISOString(), updated_at: nowIso() })
        .eq('id', job.id)
        .eq('lease_owner', WORKER_ID)
        .eq('status', 'running')
        .select('cancel_requested');
      if (error) return;
      if (!data || data.length === 0) {
        log('warn', 'lease lost; stopping run', { runId: job.run_id });
        controller.abort();
      } else if (data[0].cancel_requested) {
        controller.abort();
      }
    } catch {
      // A failed heartbeat is retried on the next tick. The lease covers short outages.
    }
  }, HEARTBEAT_MS);

  try {
    const secrets = JSON.parse(decrypt(job.secrets_encrypted)) as { apiKey?: string; githubToken?: string };
    if (job.attempts > 1) emit({ type: 'run_restarted', attempt: job.attempts });

    await runAgent({
      runId: job.run_id,
      userId: job.user_id,
      githubUsername: job.payload.githubUsername ?? null,
      messages: job.payload.messages,
      provider: job.payload.provider,
      model: job.payload.model,
      apiKey: secrets.apiKey ?? '',
      repo: job.payload.repo,
      branch: job.payload.branch,
      githubToken: secrets.githubToken,
      mode: job.payload.mode,
      intent: isIntent(job.payload.intent) ? job.payload.intent : undefined,
      emit,
      signal: controller.signal,
    });

    await chain;
    await client.from('agent_jobs').update({ status: 'done', finished_at: nowIso(), updated_at: nowIso(), lease_owner: null, lease_expires_at: null }).eq('id', job.id);
    log('info', 'job done', { runId: job.run_id });
  } catch (err: unknown) {
    await chain.catch(() => undefined);
    const message = err instanceof Error ? err.message : 'unknown error';
    if (controller.signal.aborted) {
      emit({ type: 'run_cancelled', error: 'Run cancelled.' });
      await chain;
      await client.from('agent_run_logs').update({ status: 'cancelled', updated_at: nowIso() }).eq('id', job.run_id);
      await client.from('agent_jobs').update({ status: 'cancelled', finished_at: nowIso(), updated_at: nowIso(), lease_owner: null, lease_expires_at: null }).eq('id', job.id);
      log('info', 'job cancelled', { runId: job.run_id });
    } else {
      // Log only the error class and a short message. Provider payloads and secrets are not logged.
      log('error', 'job failed', { runId: job.run_id, reason: message.slice(0, 200) });
      await client.from('agent_jobs').update({ status: 'failed', last_error: message.slice(0, 500), finished_at: nowIso(), updated_at: nowIso(), lease_owner: null, lease_expires_at: null }).eq('id', job.id);
      await client.from('agent_run_logs').update({ status: 'failed', error_message: message.slice(0, 2000), updated_at: nowIso() }).eq('id', job.run_id);
    }
  } finally {
    clearInterval(heartbeat);
    await chain.catch(() => undefined);
    activeRunId = null;
  }
}

async function jobLoop(): Promise<void> {
  log('info', 'job loop started');
  while (!stopping) {
    const client = getDb();
    if (!client) {
      await sleep(15_000);
      continue;
    }
    try {
      const { data, error } = await client.rpc('claim_agent_job', { p_worker: WORKER_ID, p_lease_seconds: LEASE_SECONDS });
      if (error) throw error;
      const job = (Array.isArray(data) ? data[0] : null) as ClaimedJob | null;
      if (!job) {
        await sleep(POLL_MS);
        continue;
      }
      await runJob(client, job);
    } catch (err: unknown) {
      log('error', 'job loop error', { reason: errorMessage(err).slice(0, 200) });
      await sleep(5_000);
    }
  }
}

server.listen(PORT, () => {
  log('info', 'worker listening', { port: PORT });
  void jobLoop();
});

// Render sends SIGTERM on deploy or restart. Stop claiming new jobs. The active run's lease expires
// and another worker resumes it, so nothing is lost.
function shutdown(signal: string) {
  log('info', 'shutting down', { signal, activeRunId });
  stopping = true;
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
