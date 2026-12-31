// GoCodar worker: Render web service.
//
// Routes
//   GET /health            Public, no DB call. Target for the cron-job.org keep-alive ping
//                          (Render free services sleep after 15 min without inbound traffic).
//   GET /internal/status   Requires `Authorization: Bearer <GOCODAR_WORKER_SECRET>`.
//                          Checks connectivity to platform Supabase with the SECRET key.
//
// Job processing (agent runs, verification builds) is added on top of this skeleton in a later phase.

import http from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const PORT = Number(process.env.PORT) || 10000;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || '';
const WORKER_SECRET = process.env.GOCODAR_WORKER_SECRET || '';
const STARTED_AT = Date.now();

function log(level, message, extra = {}) {
  // Structured, single-line logs. Never log keys, tokens or request bodies.
  console.log(JSON.stringify({ level, message, time: new Date().toISOString(), ...extra }));
}

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  log('warn', 'Supabase not configured: /internal/status will report db=not_configured');
}
if (SUPABASE_SECRET_KEY.startsWith('sb_publishable_')) {
  log('error', 'SUPABASE_SECRET_KEY holds a publishable key. Use the secret key (sb_secret_...).');
}
if (!WORKER_SECRET) {
  log('warn', 'GOCODAR_WORKER_SECRET is not set: /internal/status is disabled');
}

const supabase =
  SUPABASE_URL && SUPABASE_SECRET_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;

/** Constant-time comparison of a bearer token against the configured secret. */
function isAuthorized(header) {
  if (!WORKER_SECRET || typeof header !== 'string') return false;
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  // Hash both sides so the comparison length never leaks the secret's length.
  const a = createHash('sha256').update(token).digest();
  const b = createHash('sha256').update(WORKER_SECRET).digest();
  return timingSafeEqual(a, b) && token.length > 0;
}

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function checkDatabase() {
  if (!supabase) return 'not_configured';
  try {
    const { error } = await supabase.from('workspaces').select('id', { count: 'exact', head: true });
    if (error) {
      log('error', 'database check failed', { code: error.code ?? 'unknown' });
      return 'error';
    }
    return 'ok';
  } catch (err) {
    log('error', 'database check threw', { name: err?.name ?? 'Error' });
    return 'error';
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const isGet = req.method === 'GET' || req.method === 'HEAD';

  if (isGet && url.pathname === '/health') {
    return send(res, 200, {
      status: 'ok',
      service: 'gocodar-worker',
      uptime_s: Math.round((Date.now() - STARTED_AT) / 1000),
    });
  }

  if (isGet && url.pathname === '/internal/status') {
    if (!WORKER_SECRET) return send(res, 404, { error: 'not_found' });
    if (!isAuthorized(req.headers.authorization)) {
      return send(res, 401, { error: 'unauthorized' });
    }
    const db = await checkDatabase();
    return send(res, db === 'error' ? 503 : 200, {
      status: db === 'error' ? 'degraded' : 'ok',
      db,
      uptime_s: Math.round((Date.now() - STARTED_AT) / 1000),
    });
  }

  return send(res, 404, { error: 'not_found' });
});

server.listen(PORT, () => log('info', 'worker listening', { port: PORT }));

// Render sends SIGTERM on deploy or restart. Finish in-flight requests, then exit.
function shutdown(signal) {
  log('info', 'shutting down', { signal });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 10_000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
