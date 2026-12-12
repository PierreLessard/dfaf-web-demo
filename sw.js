// Repeat visits and instrument switches load from this cache.
// Every local asset URL carries the same content-derived ?v= (stamp-version.mjs),
// so a cached copy of a versioned URL is never stale: serve those cache-first.
// Pages are network-first, so a deploy is picked up on the next load and a page
// never references assets from another version; the cache covers offline use.
const BUILD = '?v=2358853649';
const CACHE = 'synth';
const CURRENT = new URLSearchParams(BUILD).get('v');
const current = url => url.searchParams.get('v') === CURRENT;

// The router imports a page module with a ?mount= counter so it runs again;
// the file is the same, so cache it under one key.
function key(request) {
  const url = new URL(request.url);
  url.searchParams.delete('mount');
  return url.href;
}

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const request of await cache.keys()) {
      const url = new URL(request.url);
      if (url.searchParams.has('v') && !current(url)) await cache.delete(request);
    }
    await self.clients.claim();
  })());
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(key(request));
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(key(request), response.clone());
  return response;
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(key(request), response.clone());
    return response;
  } catch (error) {
    const hit = await cache.match(key(request));
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || request.headers.has('range')) return;
  event.respondWith(current(url) ? cacheFirst(request) : networkFirst(request));
});

// The first visit loads before this worker controls the page; the page then
// lists what it loaded so those files (already in the HTTP cache) are kept.
self.addEventListener('message', event => {
  const urls = (event.data?.warm || [])
    .map(href => new URL(href, location.href))
    .filter(url => url.origin === location.origin && current(url));
  event.waitUntil(caches.open(CACHE).then(cache => Promise.all(urls.map(async url => {
    if (await cache.match(key({ url: url.href }))) return;
    const response = await fetch(url).catch(() => null);
    if (response?.ok) await cache.put(key({ url: url.href }), response);
  }))));
});
