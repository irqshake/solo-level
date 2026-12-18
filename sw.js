/* SOLO LEVEL service worker.
   Keeps the focus timer notification alive on mobile and opens the app when tapped. */
const FOCUS_TAG = 'sololevel-focus-timer';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const data = (notification && notification.data) || {};
  if (data.kind && String(data.kind).startsWith('focus-')) {
    if (notification) notification.close();
  }
  const targetUrl = data.url || self.registration.scope;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const scopeOrigin = new URL(self.registration.scope).origin;
    for (const client of windows) {
      try {
        if (new URL(client.url).origin !== scopeOrigin) continue;
        if ('focus' in client) await client.focus();
        return;
      } catch { /* try next window */ }
    }
    if (self.clients.openWindow) await self.clients.openWindow(targetUrl);
  })());
});

self.addEventListener('notificationclose', (event) => {
  const data = (event.notification && event.notification.data) || {};
  if (data.kind && String(data.kind).startsWith('focus-')) {
    event.notification.close();
  }
});
