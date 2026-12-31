export interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

const PUSH_GRANTED_KEY = 'gocodar_push_granted';
const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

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
    return await navigator.serviceWorker.register('/sw.js');
  } catch (err) {
    console.error('[GoCodar SW] Registration failed:', err);
    return null;
  }
}

/** Check if push permissions are granted */
export function isPushAlreadyGranted(): boolean {
  if (typeof window === 'undefined') return false;
  if (!('Notification' in window)) return false;
  return Notification.permission === 'granted';
}

async function saveSubscriptionOnServer(subscription: PushSubscription): Promise<boolean> {
  const res = await fetch('/api/notifications/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription.toJSON()),
  });
  return res.ok;
}

/** Subscribe this browser with the VAPID public key. Returns the subscription or null. */
async function getOrCreateSubscription(reg: ServiceWorkerRegistration): Promise<PushSubscription | null> {
  const existing = await reg.pushManager.getSubscription();
  if (existing) return existing;
  if (!PUBLIC_KEY) return null;
  return reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(PUBLIC_KEY) as unknown as ArrayBuffer,
  });
}

/** Re-attach an existing subscription to the server silently (no permission prompt). */
export async function restorePushSubscription(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    const reg = await registerServiceWorker();
    if (!reg) return false;
    const sub = await getOrCreateSubscription(reg);
    if (!sub) return false;
    return await saveSubscriptionOnServer(sub);
  } catch (err) {
    console.warn('[GoCodar Push] Silent restore failed:', err);
    return false;
  }
}

/**
 * Request permission and subscribe. Returns true only when the server has stored the subscription,
 * so the UI never claims alerts are on when they are not.
 */
export async function subscribeToPushNotifications(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (!PUBLIC_KEY) {
    console.warn('[GoCodar Push] NEXT_PUBLIC_VAPID_PUBLIC_KEY is not set.');
    return false;
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return false;
  localStorage.setItem(PUSH_GRANTED_KEY, 'true');

  const reg = await registerServiceWorker();
  if (!reg) return false;

  try {
    const sub = await getOrCreateSubscription(reg);
    if (!sub) return false;
    return await saveSubscriptionOnServer(sub);
  } catch (err) {
    console.warn('[GoCodar Push] Subscription failed:', err);
    return false;
  }
}
/** Trigger test / local notification across ServiceWorker or Window Notification API */
export async function sendLocalNotification(title: string, body: string, url = '/app') {
  if (typeof window === 'undefined' || !('Notification' in window)) return;

  if (Notification.permission !== 'granted') {
    const p = await Notification.requestPermission();
    if (p !== 'granted') return;
  }

  // 1. Try displaying via Service Worker registration
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/favicon.ico',
          badge: '/favicon.ico',
          data: { url },
        });
        return;
      }
    }
  } catch {}

  // 2. Fallback to standard window Notification constructor
  try {
    const n = new Notification(title, {
      body,
      icon: '/favicon.ico',
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (err) {
    console.error('Failed to trigger notification:', err);
  }
}
