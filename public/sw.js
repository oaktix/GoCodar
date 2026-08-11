// Service Worker for GoCoder Web Push Notifications

self.addEventListener('push', (event) => {
  if (!event.data) return;

  try {
    const data = event.data.json();
    const title = data.title || 'GoCoder Alert';
    const options = {
      body: data.body || 'Your agent has an update.',
      icon: data.icon || '/favicon.ico',
      badge: '/favicon.ico',
      data: {
        url: data.url || '/app',
        runId: data.runId,
        mode: data.mode,
      },
      tag: data.tag || 'gocoder-notification',
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch (err) {
    console.error('Push notification processing error:', err);
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || '/app';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(urlToOpen) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
