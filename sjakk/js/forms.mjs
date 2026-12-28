// SPDX-License-Identifier: GPL-3.0-only
import { byId, button, element, selectField, setOptions } from './ui.mjs';
import { importGame } from './game.mjs';
import { importVariations } from './variations.mjs';

function checkbox(label) {
  const field = element('label', '', 'vp-choice');
  const input = document.createElement('input');
  input.type = 'checkbox';
  field.append(input, document.createTextNode(' ' + label));
  return { field, input };
}

export function playForm(start) {
  const form = element('form', '', 'chess-form');
  const choices = element('div', '', 'chess-selectors');
  const opponent = selectField('Motspelar', [['machine', 'Stockfish Lite'], ['full', 'Stockfish Full (valfri, 99 MB)'], ['local', 'To ved same brett']]);
  const side = selectField('Di side', [['w', 'Kvit'], ['b', 'Svart'], ['random', 'Tilfeldig']]);
  const level = selectField('Motstand', [['0', 'Roleg'], ['7', 'Vanleg'], ['14', 'Utfordring'], ['20', 'Full styrke']]);
  const mode = selectField('Spelemåte', [['practice', 'Øv med hjelp'], ['match', 'Parti med skjult hjelp']]);
  const timing = selectField('Klokke', [['0', 'Utan klokke'], ['5', '5 minutt'], ['10', '10 minutt + 5 sekund'], ['custom', 'Eiga tid']]);
  const auto = checkbox('Snu brettet ved kvart trekk');
  const handoff = checkbox('Vis «Gje vidare» mellom trekka');
  const custom = element('div', '', 'chess-selectors');
  const numeric = (label, value, max) => {
    const field = element('label', label, 'vp-field');
    const input = element('input', '', 'vp-input');
    Object.assign(input, { type: 'number', min: 0, max, value, required: true });
    field.append(input);
    custom.append(field);
    return input;
  };
  const minutes = numeric('Minutt per side', 5, 180);
  minutes.min = 1;
  const increment = numeric('Sekund etter trekk', 0, 60);
  function sync() {
    const local = opponent.select.value === 'local';
    for (const { wrapper, select } of [side, level, mode]) {
      wrapper.hidden = local;
      select.disabled = local;
    }
    auto.field.hidden = handoff.field.hidden = !local;
    custom.hidden = timing.select.value !== 'custom';
    minutes.disabled = increment.disabled = custom.hidden;
  }
  form.addEventListener('change', sync);
  choices.append(...[opponent, side, level, mode, timing].map(field => field.wrapper));
  const begin = button('Start partiet', () => {}, 'primary');
  begin.type = 'submit';
  form.append(choices, auto.field, handoff.field, custom,
    element('p', 'Med klokke: 10 + 5 tyder at kvar spelar får 10 minutt og vinn 5 sekund etter kvart lovleg trekk. Ei gøymd fane set partiet på pause.', 'vp-help'), begin);
  sync();
  form.addEventListener('submit', event => {
    event.preventDefault();
    const time = timing.select.value;
    start({
      machine: opponent.select.value !== 'local',
      variant: opponent.select.value === 'full' ? 'full' : 'lite',
      human: side.select.value === 'random' ? (Math.random() < .5 ? 'w' : 'b') : side.select.value,
      skill: Number(level.select.value),
      practice: mode.select.value === 'practice',
      minutes: time === 'custom' ? Number(minutes.value) : Number(time),
      increment: time === 'custom' ? Number(increment.value) : (time === '10' ? 5 : 0),
      auto: auto.input.checked,
      handoff: handoff.input.checked
    });
  });
  return form;
}

export function importForm(open) {
  const form = element('form', '', 'chess-form');
  const label = element('label', 'FEN eller PGN', 'vp-field');
  const text = element('textarea', '', 'vp-input');
  text.required = true;
  text.maxLength = 64000;
  label.append(text);
  const fileLabel = element('label', 'Eller vel ei lokal fil', 'vp-field');
  const file = element('input', '', 'vp-input');
  file.type = 'file';
  file.accept = '.pgn,.fen,.txt,text/plain';
  fileLabel.append(file);
  const status = element('p', '', 'vp-notice');
  status.setAttribute('role', 'status');
  status.hidden = true;
  const feedback = message => {
    status.textContent = message;
    status.hidden = false;
  };
  file.addEventListener('change', async () => {
    const selected = file.files[0];
    if (!selected) return;
    if (selected.size > 64000) { feedback('Fila kan vere høgst 64 kB.'); return; }
    try { text.value = await selected.text(); } catch { feedback('Klarte ikkje lese den lokale fila.'); }
  });
  const submit = button('Opne på brettet', () => {}, 'primary');
  submit.type = 'submit';
  form.append(label, fileLabel, status, submit);
  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const result = importGame(text.value);
      if (result.simplified) {
        feedback('PGN-fila inneheld kommentarar eller sidegreiner. Du kan opne hovudlinja. Originalteksten blir verande i feltet til du går vidare.');
        status.append(document.createTextNode(' '), button('Opne hovudlinja', () => open(result.game)),
          button('Opne med variantar', () => {
            try { open(result.game, importVariations(text.value, result.game)); }
            catch (error) { feedback(error.message); }
          }));
      } else {
        open(result.game);
      }
    } catch (error) { feedback(error.message); }
  });
  return form;
}

const openingExamples = [
  ['Italiensk', ['e2e4','e7e5','g1f3','b8c6','f1c4'],
    'Kvit set løparen på c4 og gjer klar kort rokade.',
    'Svart kan utvikle springaren til f6 eller få løparen til c5. Sjå etter kva som skjer med e4.'],
  ['Dronninggambit', ['d2d4','d7d5','c2c4'],
    'Kvit utfordrar d5 med c-bonden.',
    'Svart kan slå på c4, støtte d5 med e6 eller støtte d5 med c6. Prøv dei og samanlikn vegane til løparane.'],
  ['Siciliansk', ['e2e4','c7c5'],
    'Kvit kan utvikle springaren til f3 og førebu d4.',
    'Svart sin c-bonde kan slå på d4 om kvit set ein bonde der. Sjå kva line som blir opna.']
];

export function openingForm(rows, open) {
  const form = element('div', '', 'chess-form');
  const examples = element('div', '', 'chess-actions');
  for (const [name, moves, white, black] of openingExamples) {
    examples.append(button(name, () => open(moves, name, [white, black]), 'tool'));
  }
  const label = element('label', 'Søk etter namn, ECO-kode eller trekk', 'vp-field');
  const search = element('input', '', 'vp-input');
  search.type = 'search';
  label.append(search);
  const results = selectField('Opningar', []);
  const status = element('p', '', 'vp-help');
  status.setAttribute('role', 'status');
  const begin = button('Opne vald opning', () => {
    const row = rows[Number(results.select.value)];
    if (results.select.value && row) open(row[2], row[1]);
  }, 'primary');
  function filter() {
    const query = search.value.trim().toLowerCase();
    const matches = [];
    for (let index = 0; index < rows.length && matches.length < 60; index++) {
      const [eco, name, moves] = rows[index];
      if ((eco + ' ' + name + ' ' + moves.join(' ')).toLowerCase().includes(query)) matches.push([String(index), eco + ' · ' + name]);
    }
    setOptions(results.select, matches);
    begin.disabled = !matches.length;
    status.textContent = matches.length === 60 ? 'Viser dei fyrste 60 treffa. Skriv meir for å avgrense søket.'
      : matches.length ? matches.length + ' treff.' : 'Ingen treff.';
  }
  search.addEventListener('input', filter);
  filter();
  form.append(examples, label, results.wrapper, status, begin);
  return form;
}

export function showSetup(...children) { byId('setup').replaceChildren(...children); }
