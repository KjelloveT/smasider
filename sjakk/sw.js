// SPDX-License-Identifier: GPL-3.0-only
'use strict';
importScripts('./pakke.js');
const { name, paths, digests } = self.SJAKK_PACK;
const scope = new URL(self.registration.scope);
const homepage = scope.href;
const cached = new Map(paths.map(path => {
  const url = new URL(path, homepage).href;
  return [url, url];
}));
cached.set(new URL('index.html', homepage).href, homepage);
const ownUrl = new URL('./sw.js', homepage).href;

async function checkCache() {
  const cache = await caches.open(name);
  const entries = await Promise.all(paths.map(path => cache.match(new URL(path, homepage).href)));
  return entries.every(Boolean);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    try {
      for (let offset = 0; offset < paths.length; offset += 12) {
        const results = await Promise.allSettled(paths.slice(offset, offset + 12).map(async path => {
          const url = new URL(path, homepage);
          const response = await fetch(url, { cache: 'reload', credentials: 'same-origin' });
          if (!response.ok || response.type === 'opaque' || new URL(response.url).origin !== scope.origin) {
            throw new Error('Manglar ' + url.pathname);
          }
          const type = response.headers.get('Content-Type') || '';
          if (url.pathname.endsWith('.wasm') && !type.includes('application/wasm')) throw new Error('Feil WASM-type');
          if (!url.pathname.endsWith('/') && type.includes('text/html')) throw new Error('Feil filtype for ' + url.pathname);
          const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
          const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
          if (hex !== digests[path]) throw new Error('Feil pakkeversjon for ' + url.pathname);
          await cache.put(url.href, response);
        }));
        const failure = results.find(result => result.status === 'rejected');
        if (failure) throw failure.reason;
      }
    } catch (error) {
      await caches.delete(name);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== scope.origin || url.href === ownUrl) return;
  const target = cached.get(url.href);
  if (!target) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    const response = await cache.match(target);
    if (response) return response;
    return fetch(event.request);
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'sjakk-status') event.waitUntil(checkCache().then(status => event.ports[0]?.postMessage(status)));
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
    if (ready.every(Boolean) && await checkCache()) await self.skipWaiting();
    else event.source?.postMessage({ type: 'sjakk-update-blocked' });
  })());
});
