const CACHE_NAME = 'wa-advance-v7';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE_ASSETS.map((asset) =>
            cache.add(new Request(asset, { cache: 'reload' }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-First strategy for all same-origin GET requests:
  // Always fetch the latest version when online (bypassing stale HTTP cache),
  // update the cache in place, and fall back to cache when offline.
  event.respondWith(
    (async () => {
      try {
        const networkResponse = await fetch(request.url, {
          cache: 'no-cache',
          credentials: 'same-origin'
        });
        if (networkResponse && networkResponse.ok) {
          const cache = await caches.open(CACHE_NAME);
          const copy = networkResponse.clone();
          if (request.mode === 'navigate') {
            await cache.put('./index.html', copy);
            await cache.put(request, networkResponse.clone());
          } else {
            await cache.put(request, copy);
          }
        }
        return networkResponse;
      } catch {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return (
            (await caches.match('./index.html')) ||
            (await caches.match('./')) ||
            new Response('Offline', { status: 503, statusText: 'Service Unavailable' })
          );
        }
        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
