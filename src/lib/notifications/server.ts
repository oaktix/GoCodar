import webpush from 'web-push';
import { getPlatformAdminClient } from '@/lib/supabase/platform-client';

/**
 * Server-side web push. Sends to every subscription registered for a user key.
 * Expired endpoints (404/410) are deleted. Endpoints that keep failing are dropped after MAX_FAILURES.
 * Never throws: a failed notification must not break an agent run.
 */

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  type: 'run_completed' | 'attention' | 'run_failed';
}

export interface SubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

const TABLE = 'push_subscriptions';
const MAX_FAILURES = 5;
const SEND_TIMEOUT_MS = 4000;
const MAX_ENDPOINT_LENGTH = 2048;

let configured: boolean | null = null;

/** Configure web-push once. Returns false when VAPID env vars are missing. */
export function isPushConfigured(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
  const priv = process.env.VAPID_PRIVATE_KEY || '';
  const subject = process.env.VAPID_SUBJECT || '';
  if (!pub || !priv || !subject) {
    configured = false;
    return false;
  }
  try {
    webpush.setVapidDetails(subject, pub, priv);
    configured = true;
  } catch {
    // Bad key format. Do not log the key itself.
    console.error('[push] VAPID configuration is invalid. Check the public/private key pair.');
    configured = false;
  }
  return configured;
}

/** Only accept well-formed push endpoints from real push services (HTTPS, bounded length). */
export function isValidSubscription(input: unknown): input is SubscriptionInput {
  if (!input || typeof input !== 'object') return false;
  const s = input as Partial<SubscriptionInput>;
  if (typeof s.endpoint !== 'string' || s.endpoint.length > MAX_ENDPOINT_LENGTH) return false;
  if (!s.endpoint.startsWith('https://')) return false;
  const keys = s.keys;
  if (!keys || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string') return false;
  return keys.p256dh.length > 0 && keys.p256dh.length < 256 && keys.auth.length > 0 && keys.auth.length < 128;
}

export function isValidUserKey(key: unknown): key is string {
  return typeof key === 'string' && /^[A-Za-z0-9_-]{1,39}$/.test(key);
}

/** Insert or update a subscription for a verified user. Endpoints are unique, so a device can only move, not be stolen. */
export async function saveSubscription(opts: {
  userKey: string;
  subscription: SubscriptionInput;
  userAgent?: string;
}): Promise<void> {
  const db = getPlatformAdminClient();
  const { error } = await db.from(TABLE).upsert(
    {
      user_key: opts.userKey,
      endpoint: opts.subscription.endpoint,
      p256dh: opts.subscription.keys.p256dh,
      auth_secret: opts.subscription.keys.auth,
      user_agent: (opts.userAgent || '').slice(0, 200) || null,
      failure_count: 0,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'endpoint' }
  );
  if (error) throw new Error('Could not save push subscription.');
}

/**
 * Browser rotated its subscription (service worker, no session). Replace the keys of an EXISTING row
 * identified by its old endpoint. Owner is unchanged. Returns false when no such row exists.
 */
export async function rotateSubscription(opts: {
  oldEndpoint: string;
  subscription: SubscriptionInput;
  userAgent?: string;
}): Promise<boolean> {
  if (!opts.oldEndpoint.startsWith('https://')) return false;
  const { data, error } = await getPlatformAdminClient()
    .from(TABLE)
    .update({
      endpoint: opts.subscription.endpoint,
      p256dh: opts.subscription.keys.p256dh,
      auth_secret: opts.subscription.keys.auth,
      user_agent: (opts.userAgent || '').slice(0, 200) || null,
      failure_count: 0,
      last_seen_at: new Date().toISOString(),
    })
    .eq('endpoint', opts.oldEndpoint)
    .select('id');
  return !error && Boolean(data && data.length > 0);
}

export async function removeSubscription(userKey: string, endpoint: string): Promise<void> {
  await getPlatformAdminClient().from(TABLE).delete().eq('endpoint', endpoint).eq('user_key', userKey);
}

/** Send a notification to every device registered for this user. Fire-and-forget safe. */
export async function notifyUser(userKey: string, payload: PushPayload): Promise<void> {
  try {
    if (!isValidUserKey(userKey) || !isPushConfigured()) return;

    const db = getPlatformAdminClient();
    const { data: rows, error } = await db
      .from(TABLE)
      .select('id, endpoint, p256dh, auth_secret, failure_count')
      .eq('user_key', userKey);
    if (error || !rows || rows.length === 0) return;

    const body = JSON.stringify({ ...payload, title: payload.title.slice(0, 80), body: payload.body.slice(0, 200) });

    await Promise.all(
      rows.map(async (row) => {
        const sub = { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth_secret } };
        try {
          await withTimeout(
            webpush.sendNotification(sub, body, { TTL: 60 * 60, urgency: 'normal' }),
            SEND_TIMEOUT_MS
          );
          await db.from(TABLE).update({ failure_count: 0, last_seen_at: new Date().toISOString() }).eq('id', row.id);
        } catch (err: unknown) {
          const status = (err as { statusCode?: number })?.statusCode;
          if (status === 404 || status === 410) {
            // Subscription expired or the user revoked permission.
            await db.from(TABLE).delete().eq('id', row.id);
            return;
          }
          const failures = (row.failure_count ?? 0) + 1;
          if (failures >= MAX_FAILURES) {
            await db.from(TABLE).delete().eq('id', row.id);
          } else {
            await db.from(TABLE).update({ failure_count: failures }).eq('id', row.id);
          }
          console.warn('[push] send failed', { status: status ?? 'timeout_or_network' });
        }
      })
    );
  } catch (err: unknown) {
    console.error('[push] notifyUser failed', err instanceof Error ? err.name : 'unknown');
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('push timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      }
    );
  });
}
