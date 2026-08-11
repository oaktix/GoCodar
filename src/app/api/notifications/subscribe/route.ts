import { NextResponse } from 'next/server';

const subscriptionsStore: any[] = [];

export async function POST(req: Request) {
  try {
    const subscription = await req.json();
    if (!subscription || !subscription.endpoint) {
      return NextResponse.json({ error: 'Invalid subscription object' }, { status: 400 });
    }

    subscriptionsStore.push({
      subscription,
      subscribedAt: new Date().toISOString(),
    });

    return NextResponse.json({ success: true, count: subscriptionsStore.length });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    activeSubscriptions: subscriptionsStore.length,
    vapidConfigured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY),
  });
}
