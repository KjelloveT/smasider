// SPDX-License-Identifier: GPL-3.0-only
import { byId, button, element, selectField } from './ui.mjs';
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
  const timing = element('fieldset','','time-grid');
  timing.append(element('legend','Kor mykje tid vil de ha?'));
  for (const [name, choices] of Object.entries({
    'Fritt val':['0','custom'], Superlyn:['1+0','2+1'], Lyn:['3+0','3+2','5+0','5+3'], Hurtig:['10+0','10+5','15+10','30+0']
  })) {
    const group = element('div','','presets');
    group.append(element('strong',name));
    for (const choice of choices) {
      const field = element('label','','time');
      const input = element('input');
      Object.assign(input,{type:'radio',name:'clock',value:choice,checked:choice==='0'});
      const text = choice==='0' ? 'Utan klokke' : choice==='custom' ? 'Eiga tid' : choice.replace('+',' + ');
      input.setAttribute('aria-label',name+' · '+text);
      field.append(input,element('span',text));
      group.append(field);
    }
    timing.append(group);
  }
  const explanation = element('p', '', 'vp-help');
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
    custom.hidden = form.elements.clock.value !== 'custom';
    const [base, plus] = form.elements.clock.value.split('+');
    explanation.textContent = base === '0' ? 'Ta den tida du treng. Ingen klokke går.'
      : (base === 'custom' ? 'Vel minutt og tillegg nedanfor.' : 'Kvar spelar får ' + base + ' minutt' +
        (+plus ? ' og ' + plus + ' sekund ekstra etter kvart trekk.' : ' utan tillegg.')) +
        ' Byter du fane, tek de pause.';
    minutes.disabled = increment.disabled = custom.hidden;
  }
  form.addEventListener('change', sync);
  choices.append(...[opponent, side, level, mode].map(field => field.wrapper));
  const begin = button('Start partiet', () => {}, 'primary');
  begin.type = 'submit';
  form.append(element('h3', 'Kven vil du spele mot?'), choices, auto.field, handoff.field,
    timing, explanation, custom, begin);
  sync();
  form.addEventListener('submit', event => {
    event.preventDefault();
    const time = form.elements.clock.value;
    start({
      machine: opponent.select.value !== 'local',
      variant: opponent.select.value === 'full' ? 'full' : 'lite',
      human: side.select.value === 'random' ? (Math.random() < .5 ? 'w' : 'b') : side.select.value,
      skill: Number(level.select.value),
      practice: mode.select.value === 'practice',
      minutes: time === 'custom' ? Number(minutes.value) : Number(time.split('+')[0]),
      increment: time === 'custom' ? Number(increment.value) : Number(time.split('+')[1] || 0),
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

export function showSetup(...children) { byId('setup').replaceChildren(...children); }
