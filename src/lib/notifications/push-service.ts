export interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

const PUSH_GRANTED_KEY = 'gocodar_push_granted';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    return reg;
  } catch (err) {
    console.error('[GoCodar SW] Registration failed:', err);
    return null;
  }
}

/** Check if the user has previously granted push permissions */
export function isPushAlreadyGranted(): boolean {
  if (typeof window === 'undefined') return false;
  if (!('Notification' in window)) return false;
  // Check both browser permission API and our localStorage flag
  return Notification.permission === 'granted' &&
    localStorage.getItem(PUSH_GRANTED_KEY) === 'true';
}

/** Restore an existing push subscription silently (no prompts) */
export async function restorePushSubscription(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    const reg = await registerServiceWorker();
    if (!reg) return false;

    const existing = await reg.pushManager.getSubscription();
    if (existing) {
      // Re-register the existing subscription with the backend
      const res = await fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(existing.toJSON()),
      });
      return res.ok;
    }

    // If no existing subscription, try to silently create one
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!publicKey) return false;

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as ArrayBuffer,
    });

    const res = await fetch('/api/notifications/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription.toJSON()),
    });

    return res.ok;
  } catch (err) {
    console.warn('[GoCodar Push] Silent restore failed:', err);
    return false;
  }
}

/** First-time opt-in: request permission and subscribe */
export async function subscribeToPushNotifications(): Promise<boolean> {
  if (typeof window === 'undefined' || !('PushManager' in window)) return false;

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return false;

  const reg = await registerServiceWorker();
  if (!reg) return false;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publicKey) {
    console.error('[GoCodar Push] VAPID public key not configured');
    return false;
  }

  try {
    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as ArrayBuffer,
    });

    const res = await fetch('/api/notifications/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription.toJSON()),
    });

    if (res.ok) {
      localStorage.setItem(PUSH_GRANTED_KEY, 'true');
    }

    return res.ok;
  } catch (err) {
    console.error('[GoCodar Push] Subscribe error:', err);
    return false;
  }
}

/** Send a local (in-tab) notification — fallback when push not needed */
export function sendLocalNotification(title: string, body: string, url = '/app') {
  if (typeof window === 'undefined' || Notification.permission !== 'granted') return;
  const n = new Notification(title, {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
  });
  n.onclick = () => {
    window.focus();
    window.location.href = url;
    n.close();
  };
}
