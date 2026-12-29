// SPDX-License-Identifier: GPL-3.0-only
import { element, button, selectField } from './ui.mjs';
import { repertoire } from './opening-repertoire.mjs';
import { previewOpening } from './study.mjs';
import { openingCourses } from './training.mjs';

const previews = new Map();
function diagram(entry) {
  if (previews.has(entry.id)) return previews.get(entry.id).cloneNode(true);
  const game = previewOpening([...entry.start,entry.key]);
  const mini = element('span','','mini-board');
  mini.setAttribute('aria-hidden','true');
  for (const rank of '87654321') for (const file of 'abcdefgh') {
    const square = file+rank, piece = game.chess.get(square);
    const cell = element('span','','mini-cell');
    if (entry.key.endsWith(square)) cell.classList.add('key-move');
    if (piece) {
      const img = element('img');
      img.alt = '';
      img.src = 'pieces/'+piece.color+piece.type.toUpperCase()+'.svg';
      cell.append(img);
    }
    mini.append(cell);
  }
  previews.set(entry.id,mini);
  return mini;
}

export function portal(rows, pick, inspect, course) {
  const page = element('div','','portal');
  const filters = element('div','','chess-selectors');
  const search = element('input','','vp-input');
  search.type = 'search';
  search.placeholder = 'Til dømes italiensk, B20 eller e2e4';
  const label = element('label','Søk etter namn, ECO-kode eller trekk','vp-field');
  label.append(search);
  const first = selectField('Første trekk',[['','Alle'],['e2e4','1. e4'],['d2d4','1. d4'],['other','Flanke og andre']]);
  const level = selectField('Erfaring',[['','Alle nivå'],['Start','For nye spelarar'],['Fordjuping','Fordjuping']]);
  const side = selectField('Eg vil øve med',[['w','Kvit'],['b','Svart']]);
  filters.append(label,first.wrapper,level.wrapper,side.wrapper);
  const result = element('p','','portal-count');
  result.setAttribute('role','status');
  const grid = element('div','','families');
  const book = element('details','','vp-accordion');
  const summary = element('summary');
  const list = element('div','','steps');
  book.append(summary,list);
  function draw() {
    const query = search.value.trim().toLowerCase();
    const category = first.select.value;
    const matches = moves => !category || (category==='other' ? !['e2e4','d2d4'].includes(moves[0]) : moves[0]===category);
    const items = repertoire.filter(e => matches([...e.start,e.key]) && (!level.select.value || level.select.value === e.level) &&
      [e.name,e.aliases,e.eco,[...e.start,e.key].join(' '),...e.lines.map(l=>l.name)].join(' ').toLowerCase().includes(query));
    result.textContent = !query && !category && !level.select.value ? 'Prøv gjerne italiensk eller dronninggambit først. Du kan velje mellom 28 opningar.' :
      items.length ? items.length + ' opningar med øving' : 'Ingen øvingar passar. Prøv eit anna søk eller sjå i boka.';
    grid.replaceChildren();
    const more = element('details','','vp-accordion');
    const rest = element('div','','families');
    more.append(element('summary','Sjå dei andre '+(items.length-4)+' opningane'),rest);
    for (const [index,entry] of items.entries()) {
      const card = element('article','','family');
      const body = element('div');
      const controls = element('div','','chess-actions');
      const colour = side.select.value;
      controls.append(button(entry.id==='dronninggambit'?'Sjå teorien':'Sjå planen',()=>pick(entry,colour,true),'tool'),
        button(entry.id==='dronninggambit'?'Øv sjølv': 'Øv som '+(colour==='w'?'kvit':'svart'),()=>pick(entry,colour,false),'positive'));
      const idx = openingCourses.findIndex(c => c.id===entry.id+'-'+(colour==='w'?'kvit':'svart'));
      if (idx>=0) controls.append(button('Med rettleiing',()=>course(idx),'quiet'));
      body.append(element('h3',entry.name),element('small',entry.level + ' · ' + entry.lines.length + ' liner'),element('p',entry.idea));
      card.append(diagram(entry),body,controls);
      (index < 4 || query ? grid : rest).append(card);
    }
    page.querySelector('.additional')?.remove();
    more.classList.add('additional');
    if (items.length>4 && !query) grid.after(more);
    const found = rows.filter(([eco,name,moves]) => matches(moves) && [eco,name,moves.join(' ')].join(' ').toLowerCase().includes(query));
    summary.textContent = 'Heile opningsboka · ' + found.length + ' treff utan nivåfilter';
    book.open = Boolean(query && !items.length && found.length);
    list.replaceChildren();
    function moreRows(offset) {
      for (const [eco,name,moves] of found.slice(offset,offset+30))
        list.append(button(eco + ' · ' + name,()=>inspect(moves,name),'quiet'));
      if (found.length > offset+30) {
        const next = button('Vis fleire',()=>{next.remove();moreRows(offset+30);},'tool');
        list.append(next);
      }
    }
    moreRows(0);
  }
  filters.addEventListener('input',draw);
  page.append(element('p','Ei opning er dei første trekka i eit parti. Sjå kva brikkene siktar mot, eller spel trekka sjølv.'),filters,result,grid,book);
  draw();
  return page;
}
