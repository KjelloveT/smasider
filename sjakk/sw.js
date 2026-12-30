// SPDX-License-Identifier: GPL-3.0-only
'use strict';
importScripts('./pakke.js');
const { name, paths, digests, optional } = self.SJAKK_PACK;
const scope = new URL(self.registration.scope);
const homepage = scope.href;
const cached = new Map(paths.map(path => {
  const url = new URL(path, homepage).href;
  return [url, url];
}));
cached.set(new URL('index.html', homepage).href, homepage);
const ownUrl = new URL('./sw.js', homepage).href;
const enginePath = path => path.startsWith('./vendor/stockfish-19.0.2/');
const extras = new Map(Object.entries(optional || {}).map(([path, digest]) => [new URL(path, homepage).href, digest]));

async function digestMatches(response, expected) {
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return hex === expected;
}

function validContent(response, url) {
  const mime = (response.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  const pathname = new URL(url).pathname;
  if (pathname.endsWith('/')) return mime === 'text/html';
  if (/\.m?js$/.test(pathname)) return /^(?:text|application)\/(?:x-)?(?:java|ecma)script$/.test(mime);
  if (pathname.endsWith('.wasm')) return mime === 'application/wasm';
  if (pathname.endsWith('.json')) return mime === 'application/json';
  if (pathname.endsWith('.css')) return mime === 'text/css';
  if (pathname.endsWith('.svg')) return mime === 'image/svg+xml';
  return mime !== 'text/html' && Boolean(mime);
}

async function checkCache() {
  const cache = await caches.open(name);
  const entries = await Promise.all(paths.map(async path => [path, Boolean(await cache.match(new URL(path, homepage).href))]));
  return {
    board: entries.every(([path, present]) => enginePath(path) || present),
    engine: entries.every(([path, present]) => !enginePath(path) || present)
  };
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    try {
      const available = async path => {
        const url = new URL(path, homepage);
        const response = await fetch(url, { cache: 'reload', credentials: 'same-origin' });
        if (!response.ok || response.type === 'opaque' || new URL(response.url).origin !== scope.origin) {
          throw new Error('Manglar ' + url.pathname);
        }
        if (!validContent(response, url)) throw new Error('Feil filtype for ' + url.pathname);
        if (!(await digestMatches(response, digests[path]))) throw new Error('Feil pakkeversjon for ' + url.pathname);
        await cache.put(url.href, response);
      };
      const board = paths.filter(path => !enginePath(path));
      for (let offset = 0; offset < board.length; offset += 12) {
        const results = await Promise.allSettled(board.slice(offset, offset + 12).map(available));
        const failure = results.find(result => result.status === 'rejected');
        if (failure) throw failure.reason;
      }
      const engine = await Promise.allSettled(paths.filter(enginePath).map(available));
      // Browsers also activate waiting workers automatically when all tabs close.
      // A partial installation can serve a new device, never replace an active version.
      if (self.registration.active && engine.some(result => result.status === 'rejected')) {
        throw new Error('Motoren manglar i oppdateringa.');
      }
    } catch (error) {
      await caches.delete(name);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => event.waitUntil((async () => {
  const status = await checkCache();
  if (status.board && status.engine) {
    const previous = (await caches.keys()).filter(key => key.startsWith('vyrdepil-sjakk-') && key !== name);
    await Promise.all(previous.slice(0, -1).map(key => caches.delete(key)));
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  // Dagslenkjer og delte stillingar brukar same HTML-fil som sjakkframsida.
  url.hash = '';
  if (event.request.method !== 'GET' || url.origin !== scope.origin || url.href === ownUrl) return;
  const target = cached.get(url.href);
  const extra = extras.get(url.href);
  if (!target && !extra) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    const stored = await cache.match(target || url.href);
    if (stored) return stored;
    const response = await fetch(event.request);
    if (!extra) return response;
    if (!response.ok) return response;
    if (!validContent(response, url) || !(await digestMatches(response, extra))) return new Response('Feil pakkeversjon.', { status: 503 });
    try { await cache.put(url.href, response.clone()); } catch { /* Pakka kan framleis brukast i økta. */ }
    return response;
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'sjakk-status') event.waitUntil(checkCache().then(status => event.ports[0]?.postMessage(status)));
  if (event.data?.type === 'sjakk-puzzle-files') {
    event.waitUntil((async () => {
      const store = await caches.open(name);
      const dataPath = new URL('data/', homepage).pathname;
      const files = (await store.keys()).map(request => new URL(request.url).pathname)
        .filter(path => path.startsWith(dataPath)).map(path => path.slice(dataPath.length));
      event.ports[0]?.postMessage(files);
    })());
  }
  if (event.data?.type !== 'sjakk-update') return;
  event.waitUntil((async () => {
    const tabs = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .filter(tab => tab.url.startsWith(homepage));
    const ready = await Promise.all(tabs.map(tab => new Promise(resolve => {
      const channel = new MessageChannel();
      const finish = value => { clearTimeout(timer); channel.port1.close(); resolve(value); };
      const timer = setTimeout(() => finish(false), 1600);
      channel.port1.onmessage = event => finish(event.data === true);
      tab.postMessage({ type: 'sjakk-check-update' }, [channel.port2]);
    })));
    const status = await checkCache();
    if (ready.every(Boolean) && status.board && status.engine) await self.skipWaiting();
    else event.source?.postMessage({ type: 'sjakk-update-blocked' });
  })());
});
