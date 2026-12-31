import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/server';
import {
  isPushConfigured,
  isValidSubscription,
  removeSubscription,
  rotateSubscription,
  saveSubscription,
} from '@/lib/notifications/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const invalid = (message: string, status = 400) =>
  NextResponse.json({ data: null, error: { code: 'INTERNAL_ERROR', message } }, { status });

/**
 * POST /api/notifications/subscribe
 * - Normal subscribe: requires a signed-in user. Owner is the verified GitHub login, never a body field.
 * - Rotation (service worker `pushsubscriptionchange`): the worker has no session, so it sends
 *   `oldEndpoint`. That endpoint must already exist; only its keys are replaced, and the owner is unchanged.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return invalid('Invalid request body.');
    if (!isPushConfigured()) {
      return NextResponse.json(
        { data: null, error: { code: 'CONNECTION_FAILED', message: 'Push notifications are not configured on this server.' } },
        { status: 503 }
      );
    }
    if (!isValidSubscription(body)) return invalid('Invalid push subscription.');

    const userAgent = req.headers.get('user-agent') || undefined;

    if (typeof body.oldEndpoint === 'string') {
      const rotated = await rotateSubscription({ oldEndpoint: body.oldEndpoint, subscription: body, userAgent });
      if (rotated) return NextResponse.json({ data: { subscribed: true, rotated: true }, error: null });
      // Not a known endpoint: fall through to the signed-in path below.
    }

    const auth = await requireUser(req);
    if (auth instanceof Response) return auth;
    if (!auth.githubUsername) return invalid('Your GitHub login is required for alerts.', 403);

    await saveSubscription({ userKey: auth.githubUsername, subscription: body, userAgent });
    return NextResponse.json({ data: { subscribed: true }, error: null });
  } catch {
    return invalid('Could not save subscription.', 500);
  }
}

/** DELETE /api/notifications/subscribe  Body: { endpoint }. Removes only the caller's own device. */
export async function DELETE(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  try {
    const body = (await req.json().catch(() => null)) as { endpoint?: unknown } | null;
    if (!body || typeof body.endpoint !== 'string') return invalid('Invalid request.');
    if (!auth.githubUsername) return invalid('Your GitHub login is required.', 403);
    await removeSubscription(auth.githubUsername, body.endpoint);
    return NextResponse.json({ data: { removed: true }, error: null });
  } catch {
    return invalid('Could not remove subscription.', 500);
  }
}

/** GET: whether the server can send push. Exposes no subscriber data. */
export async function GET(req: NextRequest) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  return NextResponse.json({ data: { configured: isPushConfigured() }, error: null });
}
