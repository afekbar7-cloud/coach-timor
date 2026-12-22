// Service worker: makes the app installable and lets it open without internet (showing the last saved screens).
// Strategy: network first, so every update on GitHub Pages shows up right away; the cache is only a fallback.
// Data requests to Supabase are never cached here.

const CACHE = 'coach-timor-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const cacheable = url.origin === location.origin
    || url.hostname === 'cdn.jsdelivr.net' || url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com');
  if (!cacheable) return;
  e.respondWith((async () => {
    try {
      const fresh = await fetch(req, url.origin === location.origin ? { cache: 'no-cache' } : undefined);
      if (fresh.ok) (await caches.open(CACHE)).put(req, fresh.clone());
      return fresh;
    } catch {
      const hit = await caches.match(req, { ignoreSearch: url.origin === location.origin });
      if (hit) return hit;
      throw new Error('offline');
    }
  })());
});
