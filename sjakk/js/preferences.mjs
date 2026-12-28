// SPDX-License-Identifier: GPL-3.0-only
import { byId, button, closeDialog, element, showDialog } from './ui.mjs';

const defaults = () => ({ version: 1, remember: false, coordinates: true, contrast: false, marks: true, completed: {}, last: null });

export function preferences() {
  const storage = typeof VyrdepilStorage === 'undefined' ? null : VyrdepilStorage;
  const saved = storage?.getGameState('sjakk');
  const state = defaults();
  if (saved?.version === 1 && saved.remember === true) {
    state.remember = true;
    for (const key of ['coordinates', 'contrast', 'marks']) {
      if (typeof saved[key] === 'boolean') state[key] = saved[key];
    }
    if (saved.completed && typeof saved.completed === 'object') {
      for (const [id, entry] of Object.entries(saved.completed).slice(0, 500)) {
        if (/^[a-zA-Z0-9-]{1,40}$/.test(id) && [1, 2].includes(entry)) state.completed[id] = entry;
      }
    }
    if (typeof saved.last === 'string' && /^[a-z0-9-]{1,40}$/.test(saved.last)) state.last = saved.last;
  }
  const save = () => {
    if (!state.remember || !storage) return false;
    storage.setGameState('sjakk', state);
    return storage.getStatus().mode === 'persistent' && storage.getGameState('sjakk')?.remember === true;
  };
  function setting(label, key, render, status) {
    const wrapper = element('label', '', 'vp-choice');
    const input = element('input');
    input.type = 'checkbox';
    input.checked = state[key];
    input.addEventListener('change', () => {
      state[key] = input.checked;
      if (key === 'remember' && !state.remember) storage?.clearGameState('sjakk');
      if (state.remember && !save()) {
        state.remember = false;
        status.textContent = 'Lagring er utilgjengeleg. Du kan halde fram i denne økta.';
        byId('remember-setting').checked = false;
      } else {
        status.textContent = state.remember ? 'Framgang blir hugsa på denne nettlesarprofilen.' : 'Framgangen blir berre halden i denne økta.';
      }
      render();
    });
    if (key === 'remember') { input.id = 'remember-setting'; input.disabled = !storage; }
    wrapper.append(input, document.createTextNode(' ' + label));
    return wrapper;
  }
  return {
    state, save,
    show(render) {
      const status = element('p');
      status.setAttribute('role', 'status');
      showDialog('Innstillingar', [
        element('p', 'Øktmodus er standard. Andre som brukar same nettlesarprofil, kan sjå framgang dersom du vel å hugse henne.'),
        setting('Hugs framgang på denne eininga', 'remember', render, status),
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
