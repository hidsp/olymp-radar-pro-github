// The next worker waits for existing tabs to close. Never purge the user's downloads.
const nameOfCache = 'orp-shell-' + build;
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(nameOfCache);
      await cache.addAll(assets.map((url) => new Request(url, { cache: 'reload' })));
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('orp-shell-') && key !== nameOfCache) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request,
    u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin || req.headers.has('authorization')) return;
  const path = u.pathname === '/' ? '/index.html' : u.pathname;
  if (!assets.includes(path)) return;
  event.respondWith(caches.open(nameOfCache).then(async (cache) => (await cache.match(path)) || fetch(req)));
});
