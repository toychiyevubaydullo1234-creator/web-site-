/* Interactive Education service worker.
 * Vazifasi: internet yo'q paytda oq ekran o'rniga "Internet yo'q" sahifasini ko'rsatish.
 * API so'rovlari va boshqa saytlar (shriftlar) keshlanmaydi — ma'lumot har doim yangi bo'ladi.
 * Statik fayllarni brauzerning HTTP keshi saqlaydi (vercel.json'dagi /assets sarlavhalari). */
const CACHE = 'panel-offline-v2'; // offline.html o'zgarsa, raqamini oshiring
const OFFLINE_URL = '/offline.html';
const PRECACHE = [OFFLINE_URL, '/favicon.svg', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return (await event.preloadResponse) || (await fetch(req));
      } catch {
        return (await caches.match(OFFLINE_URL, { cacheName: CACHE })) || Response.error();
      }
    })());
    return;
  }

  // Offline sahifaning o'z fayllari (ikonka) — keshdan
  if (PRECACHE.includes(url.pathname)) {
    event.respondWith(
      fetch(req).catch(() => caches.match(url.pathname, { cacheName: CACHE }).then((r) => r || Response.error())),
    );
  }
});
