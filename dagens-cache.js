/* Cache same-origin game assets already visited. A fresh network response wins. */
const cacheName = 'vyrdepil-dagens-v1';
const scope = new URL(self.registration.scope).pathname;
const apps = /^(?:dagens-utfordring|duldord|sudoku|talsmia|vidfaren|uvissaord|ordsmia)\//;
const otherAssets = /^(?:js|css|_resources|_libs|json)\//;
const pages = /^(?:index\.html|merke(?:\.html)?)?$/;
const homeAssets = [
  './', 'js/vyrdepil-storage.js?v=4', 'dagens-utfordring/js/calendar.js?v=2',
  'js/dagens-samling.js?v=2', 'js/dagens-samling-ui.js?v=3', 'css/dagens-samling.css?v=3',
  'css/vyrdepil-design.css?v=1.9', 'css/vyrdepil-home.css?v=15'
];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll(homeAssets);
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith('vyrdepil-dagens-') && name !== cacheName)
    .map(name => caches.delete(name)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(scope)) return;
  const path = url.pathname.slice(scope.length);
  if (!apps.test(path) && !pages.test(path)) {
    if (!otherAssets.test(path) || !request.referrer) return;
    const from = new URL(request.referrer).pathname.slice(scope.length);
    if (!apps.test(from) && !pages.test(from)) return;
  }
  // News was editable historically and must not serve a stale dated payload.
  if (path === 'dagens-utfordring/data/news.json' || request.cache === 'no-store') return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(request);
      if (response.ok && !response.redirected) {
        try { await cache.put(request, response.clone()); }
        catch { /* Playback can continue without write access to the cache. */ }
      }
      return response;
    } catch (error) {
      const saved = await cache.match(request);
      if (saved) return saved;
      throw error;
    }
  })());
});
