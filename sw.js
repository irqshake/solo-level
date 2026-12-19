/* SOLO LEVEL service worker.
   Keeps the focus timer notification alive on mobile, opens the app when tapped,
   and caches the app shell so the page still opens (and can continue in local
   mode) when there is no internet. */
const FOCUS_TAG = 'sololevel-focus-timer';
const SHELL_CACHE = 'sololevel-shell-v4';
const SHELL_PREFIX = 'sololevel-';
const SHELL_ASSETS = [
  './',
  './index.html',
  './cloud.js',
  './firebase-config.js',
  './assets/icon-192.png',
  './assets/badge-96.png',
  './assets/banner.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    /* Cache each asset independently: one 404 must not fail the install. */
    await Promise.all(SHELL_ASSETS.map((url) => cache.add(url).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(SHELL_PREFIX) && key !== SHELL_CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch { return; }
  /* Only handle this app's own files. Firebase SDK calls and other origins
     must go straight to the network. */
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  const isNavigation = request.mode === 'navigate';
  event.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        if (isNavigation) {
          cache.put('./index.html', response.clone()).catch(() => {});
          cache.put('./', response.clone()).catch(() => {});
        } else {
          cache.put(request, response.clone()).catch(() => {});
        }
      }
      return response;
    } catch (err) {
      const cached = await cache.match(isNavigation ? './index.html' : request);
      if (cached) return cached;
      if (isNavigation) {
        const root = await cache.match('./');
        if (root) return root;
      }
      return Response.error();
    }
  })());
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
