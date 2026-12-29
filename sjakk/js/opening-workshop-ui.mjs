// SPDX-License-Identifier: GPL-3.0-only
import { openingGroupName, repertoire } from './opening-repertoire.mjs';
import { workshopMatches } from './opening-workshop.mjs';
import { element, selectField, setOptions } from './ui.mjs';

export function workshopSetup(onConfigure, initial) {
  const panel = element('div', '', 'chess-form');
  const filters = element('div', '', 'chess-selectors workshop-selectors');
  const label = element('label', 'Søk etter opning, variant eller ECO', 'vp-field');
  const search = element('input', '', 'vp-input');
  search.type = 'search';
  label.append(search);
  const family = selectField('Opning i verkstaden', []);
  family.wrapper.classList.add('workshop-family');
  const categories = [...new Set(repertoire.map(entry => entry.category).filter(Boolean))];
  const category = selectField('Opningsgruppe', [['', 'Alle opningar'], ...categories.map(name => [name, name])]);
  const side = selectField('Di side i opningsøvinga', [['w', 'Kvit'], ['b', 'Svart']]);
  const level = selectField('Lengd på repetisjonen', [['2', '2 eigne trekk'], ['4', 'Inntil 4 eigne trekk'], ['8', 'Inntil 8 eigne trekk']]);
  const group = selectField('Motspel', []);
  if (initial) side.select.value = initial.side;
  const result = element('p', '', 'vp-help');
  result.setAttribute('role', 'status');
  let visible = [];

  function configure() {
    const entry = visible.find(item => family.select.value === item.id);
    if (!entry) {
      result.textContent = 'Ingen opning i verkstaden passar søket.';
      onConfigure(null);
      return;
    }
    const selection = entry.lines.filter(line => !group.select.value || line.group === group.select.value);
    result.textContent = entry.eco + ' · ' + selection.length + (selection.length === 1 ? ' teoriline' : ' teoriliner');
    onConfigure(entry, { side: side.select.value, scope: group.select.value, length: Number(level.select.value) });
  }

  function groups() {
    const entry = visible.find(item => family.select.value === item.id);
    const choices = new Map();
    for (const line of entry?.lines || []) {
      const current = choices.get(line.group);
      choices.set(line.group, { name: openingGroupName(line), count: (current?.count || 0) + 1 });
    }
    setOptions(group.select, [['', 'Blanda motspel som vekslar'],
      ...Array.from(choices, ([id, item]) => [id, item.name + ' · ' + item.count])]);
    for (const control of [group, side, level]) control.select.disabled = !entry;
    configure();
  }

  function filter() {
    const previous = family.select.value;
    visible = workshopMatches(search.value, category.select.value);
    family.select.replaceChildren();
    for (const name of categories) {
      const entries = visible.filter(item => item.category === name);
      if (!entries.length) continue;
      const options = element('optgroup');
      options.label = name;
      for (const item of entries) options.append(new Option(item.name, item.id, false, item.id === previous));
      family.select.append(options);
    }
    if (!previous && visible.some(item => item.id === 'italiensk')) family.select.value = initial?.entry.id || 'italiensk';
    groups();
  }

  search.addEventListener('input', filter);
  category.select.addEventListener('change', filter);
  family.select.addEventListener('change', groups);
  for (const field of [side, level, group]) field.select.addEventListener('change', configure);
  filters.append(category.wrapper, family.wrapper, side.wrapper, level.wrapper, group.wrapper);
  const advanced = element('details','','vp-accordion');
  advanced.append(element('summary','Byt opning, farge eller motspel'),label,filters);
  panel.append(advanced, result);
  filter();
  return panel;
}
