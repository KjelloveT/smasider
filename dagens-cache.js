/* Cache same-origin game assets already visited. A fresh network response wins. */
const cacheName = 'vyrdepil-dagens-v1';
const scope = new URL(self.registration.scope).pathname;
const apps = /^(?:dagens-utfordring|duldord|sudoku|talsmia|vidfaren|uvissaord|ordsmia)\//;
const otherAssets = /^(?:(?:js|css|_resources|_libs|json)\/|sjakk\/pieces\/logo\.png$)/;
const pages = /^(?:index(?:\.html)?|merke(?:\.html)?)?$/;
const designRegistry = 'json/vyrdepil-design.json?v=3';
const dailyLogoApps = ['duldord', 'sudoku', 'talsmia', 'vidfaren', 'ordvett', 'ordsmia', 'sjakk'];
const homeAssets = [
  './', 'js/vyrdepil-storage.js?v=5', 'dagens-utfordring/js/calendar.js?v=2',
  'js/dagens-samling.js?v=4', 'js/dagens-samling-ui.js?v=5', 'css/dagens-samling.css?v=5',
  '_resources/dagens-utfordringar/Dagsmerke-poeng.webp',
  'js/vyrdepil-design.js?v=1.1', 'css/vyrdepil-design.css?v=1.9', 'css/vyrdepil-home.css?v=15'
];

const htmlType = /^(?:text\/html|application\/xhtml\+xml)$/;
const assetTypes = {
  js: /^(?:text|application)\/(?:x-)?(?:java|ecma)script$/,
  css: /^text\/css$/,
  json: /^application\/(?:[\w.+-]+\+)?json$/,
  wasm: /^application\/wasm$/,
  image: /^image\//,
  font: /^(?:font\/|application\/(?:x-font-|font-|octet-stream$))/,
  audio: /^(?:audio\/|application\/ogg$)/
};

function matchesType(request, response) {
  const path = new URL(request.url).pathname.slice(scope.length);
  const extension = path.match(/\.([^.\/]+)$/)?.[1].toLowerCase();
  const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!type) return false;
  if (extension === 'js' || extension === 'mjs') return assetTypes.js.test(type);
  if (extension === 'css' || extension === 'wasm') return assetTypes[extension].test(type);
  if (extension === 'json' || extension === 'webmanifest' || extension === 'map') return assetTypes.json.test(type);
  if (/^(?:avif|gif|ico|jpe?g|png|svg|webp)$/.test(extension)) return assetTypes.image.test(type);
  if (/^(?:ttf|otf|woff2?)$/.test(extension)) return assetTypes.font.test(type);
  if (/^(?:mp3|ogg|wav|webm)$/.test(extension)) return assetTypes.audio.test(type) || type === 'video/webm';
  if (request.mode === 'navigate' || pages.test(path) || extension === 'html') return htmlType.test(type);
  return !htmlType.test(type);
}

function allowsStorage(response) {
  return !/(?:^|,)\s*no-store\s*(?:,|$)/i.test(response.headers.get('cache-control') || '');
}

async function goodCacheMatch(cache, request) {
  const saved = await cache.match(request);
  return saved?.ok && allowsStorage(saved) && matchesType(request, saved) ? saved : undefined;
}

async function precacheAsset(path) {
  const url = new URL(path, self.registration.scope);
  if (url.origin !== self.location.origin) throw new Error('Ekstern fil i fråkopla pakke: ' + path);
  const request = new Request(url, { cache: 'reload' });
  const response = await fetch(request);
  if (!response.ok || response.redirected || !allowsStorage(response) || !matchesType(request, response)) {
    throw new Error('Ugyldig fil for spel utan nett: ' + path);
  }
  return [request, response];
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  const [design, assets] = await Promise.all([
    precacheAsset(designRegistry),
    Promise.all(homeAssets.map(precacheAsset))
  ]);
  const registry = await design[1].clone().json();
  const logoPaths = dailyLogoApps.map(appId => registry.logo.files[appId]);
  if (logoPaths.some(path => !path)) throw new Error('Ein dagslogo manglar i designregisteret.');
  const logos = await Promise.all([
    '_resources/dagens-utfordringar/Vyrde-stoppeklokke.webp', ...logoPaths
  ].map(precacheAsset));
  await Promise.all([design, ...assets, ...logos].map(([request, response]) => cache.put(request, response)));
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
      if (!response.ok) return response;
      const cacheable = allowsStorage(response);
      if (!matchesType(request, response)) {
        const saved = cacheable && await goodCacheMatch(cache, request);
        return saved || new Response('Feil filtype frå tenaren.', {
          status: 502, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
      if (!response.redirected) {
        try {
          if (cacheable) await cache.put(request, response.clone());
          else await cache.delete(request);
        } catch { /* Playback can continue without write access to the cache. */ }
      }
      return response;
    } catch (error) {
      const saved = await goodCacheMatch(cache, request);
      if (saved) return saved;
      throw error;
    }
  })());
});
