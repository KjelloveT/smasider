// SPDX-License-Identifier: GPL-3.0-only
import { byId, button, closeDialog, element, showDialog } from './ui.mjs';
import { readProgress } from './progress.mjs';

const defaults = () => ({ version: 3, games: [], coordinates: true, contrast: false, marks: true, stream: {}, completed: {}, openingRounds: {}, last: null });

export function preferences() {
  const storage = typeof VyrdepilStorage === 'undefined' ? null : VyrdepilStorage;
  const saved = storage?.getGameState('sjakk');
  const state = defaults();
  if ([1, 2, 3].includes(saved?.version)) {
    const games = Array.isArray(saved.games) ? saved.games : [saved.lastGame];
    state.games = games.filter(pgn => typeof pgn === 'string' && pgn.length && pgn.length < 64000).slice(0, 10);
    for (const key of ['coordinates', 'contrast', 'marks']) {
      if (typeof saved[key] === 'boolean') state[key] = saved[key];
    }
    {
      state.completed = readProgress(saved.completed);
      if (Array.isArray(saved.stream?.seen)) state.stream = { ...saved.stream, seen: saved.stream.seen.filter(id=>typeof id==='string' && /^[a-zA-Z0-9]{5}$/.test(id)).slice(-30108) };
      for (const [id, count] of Object.entries(saved.openingRounds || {}).slice(0, 200)) {
        if (/^opning-[a-z0-9-]{1,64}$/.test(id) && Number.isInteger(count) && count >= 1 && count <= 1000000) {
          state.openingRounds[id] = count;
        }
      }
    }
    if (typeof saved.last === 'string' && /^[a-z0-9-]{1,40}$/.test(saved.last)) state.last = saved.last;
  }
  const save = () => {
    if (!storage) return false;
    storage.setGameState('sjakk', state);
    return storage.getStatus().mode === 'persistent';
  };
  let active = null;
  function record(pgn, token) {
    if (active !== token) {
      if (!pgn) return;
      state.games.unshift(pgn);
      state.games.length = Math.min(10, state.games.length);
      active = token;
    } else if (!pgn) {
      state.games.shift();
      active = null;
    } else if (pgn === state.games[0]) return;
    else state.games[0] = pgn;
    save();
  }
  function setting(label, key, render, status) {
    const wrapper = element('label', '', 'vp-choice');
    const input = element('input');
    input.type = 'checkbox';
    input.checked = state[key];
    input.addEventListener('change', () => {
      state[key] = input.checked;
      status.textContent = save() ? 'Valet er lagra.' : 'Du kan halde fram i denne økta. Lagring er utilgjengeleg.';
      render();
    });
    wrapper.append(input, document.createTextNode(' ' + label));
    return wrapper;
  }
  return {
    state, save, record,
    show(render) {
      const status = element('p');
      status.setAttribute('role', 'status');
      showDialog('Innstillingar', [
        element('h3', 'Brettet'),
        setting('Vis koordinatar', 'coordinates', render, status),
        setting('Sterkare kontrast på brettet', 'contrast', render, status),
        setting('Vis lovlege trekk', 'marks', render, status),
        element('h3', 'På denne eininga'),
        element('p', storage?.getStatus().mode === 'persistent'
          ? 'Nettlesaren hugsar vala, viste nøtter, framgangen og dei ti siste partia automatisk. Andre på same profil kan sjå dei. Nettlesaren kan slette dataa.'
          : 'Du kan spele vidare, men nettlesaren hugsar berre denne økta.'),
        status,
        ...['framgang', 'partihistorikk'].map((name, i) => {
          const control = button('Slett ' + name, () => {
            if (!control.dataset.confirm) {
              control.dataset.confirm = 'yes';
              control.textContent = 'Stadfest sletting av ' + name;
              return;
            }
            if (i) { state.games = []; active = null; }
            else Object.assign(state, { stream: {}, completed: {}, openingRounds: {}, last: null });
            status.textContent = save() ? 'Sletta.' : 'Fjerna i denne økta.';
            control.disabled = true;
            render(i ? 'games' : 'progress');
          }, 'danger');
          return control;
        }),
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
