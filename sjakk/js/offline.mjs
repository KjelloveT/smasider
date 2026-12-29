// SPDX-License-Identifier: GPL-3.0-only
import { byId } from './ui.mjs';
import { Engine } from './engine.mjs';

export async function startOffline(canUpdate) {
  const notice = byId('offline');
  const update = byId('update');
  if (!('serviceWorker' in navigator)) {
    notice.textContent = 'Fråkopla omstart krev HTTPS eller ein lokal nettstad.';
    return;
  }
  let registration;
  const workerURL = new URL('../sw.js', import.meta.url);
  const chessController = () => {
    const controller = navigator.serviceWorker.controller;
    return controller?.scriptURL === workerURL.href ? controller : null;
  };
  const checkUpdate = () => { update.hidden = !registration?.waiting || !chessController(); };
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'sjakk-check-update') {
      event.ports[0]?.postMessage(canUpdate());
    }
    if (event.data?.type === 'sjakk-update-blocked') {
      refreshing = false;
      notice.textContent = 'Avslutt aktive sjakkparti i alle faner før du byter utgåve.';
    }
  });
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    checkUpdate();
    if (refreshing && chessController()) location.reload();
  });
  update.addEventListener('click', () => {
    if (!canUpdate()) {
      notice.textContent = 'Avslutt partiet før du byter utgåve.';
      return;
    }
    refreshing = true;
    registration?.waiting?.postMessage({ type: 'sjakk-update' });
  });
  try {
    registration = await navigator.serviceWorker.register(workerURL, { updateViaCache: 'none' });
    registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', checkUpdate));
    checkUpdate();
    const controller = await new Promise((resolve, reject) => {
      if (chessController()) { resolve(chessController()); return; }
      const finish = (error) => {
        clearTimeout(timer);
        navigator.serviceWorker.removeEventListener('controllerchange', adopted);
        if (error) reject(error);
        else resolve(chessController());
      };
      const adopted = () => { if (chessController()) finish(); };
      const timer = setTimeout(() => finish(new Error('Fråkopla pakke er ikkje ferdig. Last sida på nytt for å prøve att.')), 30000);
      navigator.serviceWorker.addEventListener('controllerchange', adopted);
      const installing = registration.installing;
      installing?.addEventListener('statechange', () => {
        if (installing.state === 'redundant' && !chessController()) {
          finish(new Error('Fråkopla pakke manglar filer eller har feil filtype. Last sida på nytt for å prøve att.'));
        }
      });
    });
    if (!controller) {
      throw new Error('Fråkopla pakke ventar på å ta over sida. Last henne på nytt.');
    }
    const channel = new MessageChannel();
    const complete = await new Promise(resolve => {
      const timer = setTimeout(() => resolve(false), 6000);
      channel.port1.onmessage = event => { clearTimeout(timer); resolve(event.data); };
      controller.postMessage({ type: 'sjakk-status' }, [channel.port2]);
    });
    channel.port1.close();
    if (!complete?.board) throw new Error('Fråkopla pakke manglar filer. Fjern pakken i innstillingane og last sida på nytt.');
    if (!complete.engine) {
      notice.textContent = 'Brettet er klart utan nett. Motoren manglar. Slett fråkopla pakke i innstillingane og last inn på nytt for å reparere.';
      return;
    }
    notice.textContent = 'Brettet er klart. Kontrollerer den lokale motoren …';
    try {
      await new Engine().probe();
      notice.textContent = 'Klar utan nett';
    } catch {
      notice.textContent = 'Brettet er klart utan nett. Den lokale motoren bestod ikkje prøva.';
    }
  } catch (error) {
    notice.textContent = error.message;
  }
}

export async function installedPuzzleFiles() {
  const controller = navigator.serviceWorker?.controller;
  if (controller?.scriptURL !== new URL('../sw.js', import.meta.url).href) return [];
  const channel = new MessageChannel();
  return new Promise(resolve => {
    const finish = files => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(files);
    };
    const timer = setTimeout(() => finish([]), 1500);
    channel.port1.onmessage = event => finish(Array.isArray(event.data) ? event.data : []);
    controller.postMessage({ type: 'sjakk-puzzle-files' }, [channel.port2]);
  });
}
