/*
 * CrackCMS service worker: makes the website installable as an app (manifest.json; components/PWAProvider.tsx)
 * and shows offline.html when a page cannot load, instead of the browser's error page.
 *
 * It caches nothing but that one page. Pages, API answers and account data always come from the network, so a
 * shared phone never shows another person's data, and a deploy is live at once. Only page loads (navigations)
 * go through it; scripts, images and API calls are left to the browser.
 */
const OFFLINE_CACHE = 'crackcms-offline-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(OFFLINE_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Page loads start while the worker wakes up (no extra delay).
    if (self.registration.navigationPreload) {
      await self.registration.navigationPreload.enable();
    }
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((key) => key.startsWith('crackcms-offline-') && key !== OFFLINE_CACHE).map((key) => caches.delete(key)),
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  event.respondWith((async () => {
    try {
      const preloaded = await event.preloadResponse;
      if (preloaded) return preloaded;
      return await fetch(request);
    } catch (error) {
      const offline = await caches.match(OFFLINE_URL);
      return offline || Response.error();
    }
  })());
});
