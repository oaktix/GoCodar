import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

// Persist subscriptions to a JSON file in /tmp (survives hot reloads, but not full restarts)
// In production, swap this for a real DB (Supabase, Redis, etc.)
const STORE_PATH = path.join(process.cwd(), '.next', 'push-subscriptions.json');

function loadStore(): any[] {
  try {
    if (fs.existsSync(STORE_PATH)) {
      return JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
    }
  } catch {}
  return [];
}

function saveStore(store: any[]) {
  try {
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Push Store] Failed to persist:', err);
  }
}

export async function POST(req: Request) {
  try {
    const subscription = await req.json();
    if (!subscription?.endpoint) {
      return NextResponse.json({ error: 'Invalid subscription object' }, { status: 400 });
    }

    const store = loadStore();

    // Deduplicate by endpoint
    const idx = store.findIndex((s) => s.subscription?.endpoint === subscription.endpoint);
    if (idx >= 0) {
      store[idx] = { subscription, updatedAt: new Date().toISOString() };
    } else {
      store.push({ subscription, subscribedAt: new Date().toISOString() });
    }

    saveStore(store);
    return NextResponse.json({ success: true, count: store.length });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET() {
  const store = loadStore();
  return NextResponse.json({
    activeSubscriptions: store.length,
    vapidConfigured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY),
  });
}
