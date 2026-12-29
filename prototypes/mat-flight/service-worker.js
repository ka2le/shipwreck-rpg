// Vite supplies the version and the file list for this build.
const scope = self.registration.scope;
const prefix = scope+'offline:';
const cacheName = prefix+version;
const absolute = path => new URL(path, scope).href;
const urls = new Set([...files,...Object.values(models).flat()].map(absolute));
const home = scope+'index.html';
let selected = 'forest', saving;

async function save(cache,url) {
  const response = await fetch(url,{cache:url.startsWith(scope) ? 'reload' : 'default'});
  const html = response.headers.get('content-type')?.includes('text/html');
  if (!response.ok || (html && url !== home)) throw new Error('Missing Flying Mat file '+url);
  await cache.put(url,response);
}

// Keep completed downloads across an interrupted installation. All five
// landscapes share the game code. Their animals use different large files.
async function fill() {
  const cache = await caches.open(cacheName);
  const missing = new Set(urls);
  for (const request of await cache.keys()) missing.delete(request.url);
  const shared = files.map(absolute).filter(url => missing.has(url));
  while (missing.size) {
    // Reconsider the selected course between batches, even during a flight.
    const first = models[selected].map(absolute).filter(url => missing.has(url));
    const batch = shared.length ? shared.splice(0,4) : (first.length ? first : [...missing]).slice(0,4);
    await Promise.all(batch.map(url => save(cache,url)));
    for (const url of batch) missing.delete(url);
  }
}
const prepare = () => saving ??= fill().finally(() => { saving = null; });

// Keep the previous complete build in charge until its last player leaves,
// unless the page itself has already loaded this build's entry module.
self.addEventListener('install', event => event.waitUntil(prepare()));
self.addEventListener('message', event => {
  const {type,level,entry} = event.data ?? {};
  if (Object.hasOwn(models,level)) selected = level;
  if (type === 'prefer' && urls.has(entry)) event.waitUntil(self.skipWaiting());
  if (type !== 'offline-check') return;
  event.waitUntil(prepare().then(
    () => event.source.postMessage({type:'offline',ready:true}),
    error => event.source.postMessage({type:'offline',ready:false,error:String(error)})
  ));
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
  const url = request.mode === 'navigate' && (page === scope || page === home) ? home : request.url;
  if (!urls.has(url)) return;
  // Keep the HTML and the exact hashed modules from the same build. Even the
  // home screen opens straight from this cache on a slow or dead connection.
  event.respondWith(caches.match(url,{cacheName,ignoreVary:true}).then(hit => hit || fetch(request)));
});
