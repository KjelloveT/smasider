// SPDX-License-Identifier: GPL-3.0-only
import { byId, button, closeDialog, element, showDialog } from './ui.mjs';
import { readProgress } from './progress.mjs';

const defaults = () => ({ version: 2, remember: false, rememberGame: false, lastGame: null, coordinates: true, contrast: false, marks: true, completed: {}, openingRounds: {}, last: null });

export function preferences() {
  const storage = typeof VyrdepilStorage === 'undefined' ? null : VyrdepilStorage;
  const saved = storage?.getGameState('sjakk');
  const state = defaults();
  if ([1, 2].includes(saved?.version)) {
    state.remember = saved.remember === true;
    state.rememberGame = saved.rememberGame === true;
    if (state.rememberGame && typeof saved.lastGame === 'string' && saved.lastGame.length < 64000) {
      state.lastGame = saved.lastGame;
    }
    for (const key of ['coordinates', 'contrast', 'marks']) {
      if (typeof saved[key] === 'boolean') state[key] = saved[key];
    }
    if (state.remember) {
      state.completed = readProgress(saved.completed);
      for (const [id, count] of Object.entries(saved.openingRounds || {}).slice(0, 200)) {
        if (/^opning-[a-z0-9-]{1,64}$/.test(id) && Number.isInteger(count) && count >= 1 && count <= 1000000) {
          state.openingRounds[id] = count;
        }
      }
    }
    if (state.remember && typeof saved.last === 'string' && /^[a-z0-9-]{1,40}$/.test(saved.last)) state.last = saved.last;
  }
  const save = () => {
    if (!storage) return false;
    if (!state.remember && !state.rememberGame) {
      if (storage.hasGameState('sjakk')) storage.clearGameState('sjakk');
      return true;
    }
    const data = { ...state, completed: state.remember ? state.completed : {},
      openingRounds: state.remember ? state.openingRounds : {},
      last: state.remember ? state.last : null, lastGame: state.rememberGame ? state.lastGame : null };
    storage.setGameState('sjakk', data);
    return storage.getStatus().mode === 'persistent';
  };
  function setting(label, key, render, status) {
    const wrapper = element('label', '', 'vp-choice');
    const input = element('input');
    input.type = 'checkbox';
    input.checked = state[key];
    input.addEventListener('change', () => {
      state[key] = input.checked;
      if (key === 'rememberGame' && !state.rememberGame) state.lastGame = null;
      if (!save()) {
        state.remember = false;
        state.rememberGame = false;
        status.textContent = 'Lagring er utilgjengeleg. Du kan halde fram i denne økta.';
        for (const field of ['remember', 'rememberGame']) byId(field + '-setting').checked = false;
      } else {
        status.textContent = state.remember || state.rememberGame
          ? 'Dei valde opplysningane blir hugsa på denne nettlesarprofilen.' : 'Val og framgang blir berre haldne i denne økta.';
      }
      render();
    });
    if (key === 'remember' || key === 'rememberGame') { input.id = key + '-setting'; input.disabled = !storage; }
    wrapper.append(input, document.createTextNode(' ' + label));
    return wrapper;
  }
  return {
    state, save,
    show(render) {
      const status = element('p');
      status.setAttribute('role', 'status');
      showDialog('Innstillingar', [
        element('p', 'Øktmodus er standard. Andre som brukar same nettlesarprofil, kan sjå det du vel å hugse.'),
        setting('Hugs framgang på denne eininga', 'remember', render, status),
        setting('Hugs siste anonyme parti', 'rememberGame', render, status),
        setting('Vis koordinatar', 'coordinates', render, status),
        setting('Sterkare kontrast på brettet', 'contrast', render, status),
        setting('Marker lovlege mål etter val', 'marks', render, status),
        status,
        button('Gløym meg på denne eininga', () => {
          storage?.clearGameState('sjakk');
          Object.assign(state, defaults());
          render();
          closeDialog();
        }, 'danger'),
        button('Fjern fråkopla pakke', async () => {
          try {
            for (const key of await caches.keys()) if (key.startsWith('vyrdepil-sjakk-')) await caches.delete(key);
            const registration = await navigator.serviceWorker.getRegistration(location.href);
            if (registration?.scope === new URL('../', import.meta.url).href) await registration.unregister();
            byId('offline').textContent = 'Fråkopla pakke er fjerna. Last sida på nytt for å installere henne att.';
            status.textContent = 'Sjakkpakken vart fjerna.';
          } catch { status.textContent = 'Klarte ikkje fjerne sjakkpakken.'; }
        }, 'quiet')
      ]);
    }
  };
}
