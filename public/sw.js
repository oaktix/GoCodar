// GoCodar Service Worker — Push Notifications, Offline Cache, Background Sync
const CACHE_NAME = 'gocodar-v1';
const OFFLINE_URLS = ['/', '/app'];

// ── Install: Cache critical shell ──────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_URLS))
  );
  self.skipWaiting();
});

// ── Activate: Clean old caches ─────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ── Push: Receive and show notification ───────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data = {};
  try {
    data = event.data.json();
  } catch {
    data = { title: 'GoCodar', body: event.data.text() };
  }

  const title = data.title || 'GoCodar';
  const options = {
    body: data.body || 'Your workspace has an update.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    image: data.image || undefined,
    vibrate: [200, 100, 200],
    timestamp: Date.now(),
    requireInteraction: data.requireInteraction || false,
    data: {
      url: data.url || '/app',
      runId: data.runId,
      type: data.type || 'general',
    },
    actions: data.actions || [
      { action: 'open', title: 'Open Workspace' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
    tag: data.tag || 'gocodar-notification',
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// ── Notification Click: Open or focus workspace ───────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') return;

  const urlToOpen = event.notification.data?.url || '/app';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // If workspace tab is already open, focus it
      for (const client of windowClients) {
        if (client.url.includes('/app') && 'focus' in client) {
          return client.focus().then(() => {
            client.postMessage({ type: 'NOTIFICATION_CLICKED', url: urlToOpen });
          });
        }
      }
      // Otherwise open new tab
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

// ── Push Subscription Change: Re-subscribe automatically ─────────────────
// The browser rotated the subscription. Re-subscribe with the SAME application server key (required),
// then tell the server which old endpoint to replace so the device keeps its notifications.
self.addEventListener('pushsubscriptionchange', (event) => {
  const oldSub = event.oldSubscription;
  const appKey = event.newSubscription?.options?.applicationServerKey || oldSub?.options?.applicationServerKey;
  const resubscribe = event.newSubscription
    ? Promise.resolve(event.newSubscription)
    : self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey });

  event.waitUntil(
    resubscribe.then((subscription) =>
      fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...subscription.toJSON(),
          oldEndpoint: oldSub?.endpoint,
        }),
      })
    )
  );
});
