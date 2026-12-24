// Vite supplies the version and the file list for this build.
const scope = self.registration.scope;
const prefix = scope+'offline:';
const cacheName = prefix+version;
const urls = new Set(files.map(path => new URL(path, scope).href));
const home = scope+'index.html';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...urls].map(url => new Request(url, {
      cache: url.startsWith(scope) ? 'reload' : 'default'
    })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const page = request.url.split('?')[0];
  if (request.mode === 'navigate' && (page === scope || page === home)) {
    event.respondWith(fetch(request, {cache:'no-cache'}).catch(() => caches.match(home, {cacheName})));
  } else if (urls.has(request.url)) {
    // Match the exact precache URL. Module requests can carry a different
    // Origin header from installation on hosts that send Vary: Origin.
    event.respondWith(caches.match(request.url, {cacheName}).then(hit => hit || fetch(request)));
  }
});
