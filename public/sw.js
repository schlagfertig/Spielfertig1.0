// SCHLAGFERTIG LIVE – Service Worker
const CACHE = 'spielfertig-v104';
const PRECACHE = ['/', '/index.html', '/Logo-light.png', '/logo-schlagfertig.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/favicon.ico'];

async function putIfOk(cache, key, response) {
  if (!response || !response.ok || response.redirected) return;
  await cache.put(key, response.clone());
}

function fetchWithDeadline(req, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(req, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async (path) => {
      try {
        const res = await fetch(path, { cache: 'reload' });
        await putIfOk(cache, path, res);
      } catch (_) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.hostname.includes('supabase.co')) return;
  const path = url.pathname + url.search;
  const isDocument = req.mode === 'navigate' || req.destination === 'document' || path === '/' || path.endsWith('.html');
  const isHashed = path.indexOf('/assets/') === 0;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (isHashed) {
      const hit = await cache.match(path);
      if (hit) return hit;
    }
    try {
      const response = await fetchWithDeadline(req, isDocument ? 4000 : 15000);
      await putIfOk(cache, path, response);
      return response;
    } catch (_) {
      const cached = await cache.match(path) || await cache.match(req);
      if (cached) return cached;
      if (isDocument) {
        const shell = await cache.match('/index.html') || await cache.match('/');
        if (shell) return shell;
      }
      return new Response('offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
