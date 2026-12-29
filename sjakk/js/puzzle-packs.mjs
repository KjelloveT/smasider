// SPDX-License-Identifier: GPL-3.0-only
import { makeRound } from './exercises.mjs';
import { showSetup } from './forms.mjs';
import { installedPuzzleFiles } from './offline.mjs';
import { loadData } from './study.mjs';
import { button, element, selectField } from './ui.mjs';

const filename = pack => pack.id + '.json';
const extra = { id: 'notter-ekstra', count: 2700 };
const goals = [['0', 'Fem blanda'], ['1', 'Matt i eitt'], ['2', 'Matt i to'], ['tactics', 'Taktikk og forsvar']];

function validPack(pack) {
  return pack && /^(?:[a-z-]+-[12]|taktikk-[a-z-]+)$/.test(pack.id) &&
    Number.isInteger(pack.bytes) && pack.bytes > 0 &&
    Number.isInteger(pack.count) && pack.count > 0 && typeof pack.title === 'string';
}

async function readPack(pack) {
  const data = await loadData(filename(pack));
  if (data.version !== 1 || data.puzzles.length !== pack.count ||
    (pack.tag && !data.puzzles.every(item => item.mate === (pack.mate || 0) && item.tags.includes(pack.tag)))) {
    throw new Error('Pakka er ufullstendig.');
  }
  return data.puzzles.map(item => ({ ...item, theme: pack.tag }));
}

export async function puzzleSetup({ current, onRound, note, completed }) {
  const loading = element('p', 'Lastar nøttepakka frå Vyrdepil …');
  loading.setAttribute('role', 'status');
  showSetup(loading);
  try {
    const [base, matt, tactics, files] = await Promise.all([
      loadData('notter.json'), loadData('temapakkar.json').catch(() => null),
      loadData('taktikkpakkar.json').catch(() => null), installedPuzzleFiles()
    ]);
    if (!current()) return;
    const packs = [matt, tactics].flatMap(index =>
      index?.version === 1 && Array.isArray(index.packs) ? index.packs.filter(validPack) : []);
    const installed = new Map();
    const alreadyLocal = [extra, ...packs].filter(pack => files.includes(filename(pack)));
    await Promise.all(alreadyLocal.map(async pack => {
      try { installed.set(pack.id, await readPack(pack)); }
      catch { /* The chooser can retry a missing download. */ }
    }));
    if (!current()) return;

    const goal = selectField('Vel nøttepakke', goals);
    const side = selectField('Side', [['', 'Begge fargar'], ['w', 'Kvit'], ['b', 'Svart']]);
    const choose = selectField('Valfri temapakke', []);
    for (const [name, group] of [['Taktikk og forsvar', packs.filter(pack => !pack.mate)],
      ['Matt', packs.filter(pack => pack.mate)]]) {
      if (!group.length) continue;
      const options = element('optgroup');
      options.label = name;
      for (const pack of group) options.append(new Option(pack.title + ' · ' + pack.count +
        ' nøtter · ' + Math.ceil(pack.bytes / 1024) + ' kB', pack.id));
      choose.select.append(options);
    }
    const selected = new Option('', 'selected');
    let selection;
    const start = () => {
      const mode = goal.select.value;
      const items = mode === 'selected' ? installed.get(selection.id) : [...base.puzzles, ...Array.from(installed.values()).flat()];
      const round = makeRound(items, mode === 'selected' ? 0 : mode === 'tactics' ? mode : Number(mode),
        side.select.value, completed);
      if (!round.length) { note('Ingen nøtter med desse vala. Hent ei temapakke eller byt side.'); return false; }
      onRound(round);
      return true;
    };
    const install = async (pack, control, selectTheme) => {
      control.disabled = true;
      try {
        const loaded = installed.get(pack.id) || await readPack(pack);
        if (!current()) return;
        installed.set(pack.id, loaded);
        if (selectTheme) {
          selection = pack;
          selected.textContent = pack.title;
          goal.select.append(selected);
          goal.select.value = 'selected';
          if (start()) note(pack.title + ' er vald. Vel «Fem blanda» for å blande alle henta pakkar.');
        } else {
          control.textContent = '3 000 nøtter klare';
          note('Den utvida mattpakka er klar. Ho er med neste gong du vel «Fem blanda».');
        }
      } catch {
        if (current()) note('Pakka er utilgjengeleg. Du kan framleis bruke dei pakkane som er lasta.');
      } finally {
        control.disabled = false;
      }
    };
    const expanded = button(installed.has(extra.id) ? '3 000 nøtter klare' : 'Hent utvida mattpakke',
      () => install(extra, expanded, false), 'tool');
    const fetchPack = button('Hent vald temapakke', () => {
      const pack = packs.find(entry => entry.id === choose.select.value);
      if (pack) install(pack, fetchPack, true);
    }, 'tool');
    const controls = element('div', '', 'chess-actions');
    const options = element('details','','vp-accordion');
    options.append(element('summary','Vel tema, farge eller fleire nøtter'),controls);
    controls.append(goal.wrapper, side.wrapper, button('Start fem nøtter', () => { if (start()) options.open=false; }, 'primary'), expanded);
    if (packs.length) controls.append(choose.wrapper, fetchPack);
    showSetup(options);
    start();
  } catch (error) {
    if (current()) showSetup(element('p', error.message),
      button('Prøv att', () => puzzleSetup({ current, onRound, note, completed })));
  }
}
