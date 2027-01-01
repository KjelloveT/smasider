// SPDX-License-Identifier: GPL-3.0-only
import { button, element } from './ui.mjs';
import { lessons } from './lessons.mjs';

export const worlds = [
  [0, 'Rutehagen', 'Les bokstaven og talet for å finne ei rute.'],
  [6, 'Tårnskogen', 'Følg tårnet rett og løparen på skrå. Dronninga kan begge delar.'],
  [14, 'Spranget', 'Utforsk hoppa til springaren, stega til kongen og slaga til bonden.'],
  [20, 'Kongeborga', 'Når kongen er truga, står han i sjakk. Finn ein trygg veg ut.'],
  [25, 'Bondebrua', 'Prøv dei første trekka og lær om rokade og forvandling.'],
  [33, 'Speidartoppen', 'Leit etter to trugsmål på ein gong, ei uverna brikke og matt.'],
  [36, 'Sluttvika', 'Få brikkene til å samarbeide. Sjå forskjell på matt og patt.'],
  [38, 'Opningsslottet', 'Bruk det du kan i to vanlege opningar.']
].map(([start, name, goal], index, all) => ({
  start, name, goal, index, end: all[index+1]?.[0] ?? lessons.length
}));
export const worldOf = index => worlds.find(w => index >= w.start && index < w.end);
export const nextStep = (state, start = 0, end = lessons.length) => {
  const missing = lessons.findIndex((l,i) => i >= start && i < end && !state.completed[l.id]);
  return missing < 0 ? start : missing;
};

export function landscape(state, choose, resume) {
  const map = element('nav', '', 'landscape');
  map.setAttribute('aria-label', 'Vel ei verd');
  const next = nextStep(state);
  for (const w of worlds) {
    const count = lessons.slice(w.start,w.end).filter(l => state.completed[l.id]).length;
    const here = worldOf(next) === w && count < w.end-w.start;
    const sign = button('', () => choose(w), here ? 'positive' : 'quiet');
    sign.classList.add('place', 'place-' + w.index);
    sign.append(element('span', count === w.end-w.start ? '✓' : String(w.index+1), 'number'),
      element('strong', w.name), element('small', count + ' av ' + (w.end-w.start)));
    if (here) sign.setAttribute('aria-current','step');
    map.append(sign);
  }
  const completed = lessons.filter(l => state.completed[l.id]).length;
  const bar = element('div','','trail-next');
  bar.append(element('strong',completed + ' av 40 oppdrag løyste'),
    button((completed === 40 ? 'Prøv igjen' : completed ? 'Neste oppdrag' : 'Start her') + ' · ' + lessons[next].title, () => resume(next), 'primary'));
  return [bar, map];
}

export function chapter(w, state, go) {
  const panel = element('div','','chapter place-' + w.index);
  const list = element('div','','steps');
  const next = nextStep(state,w.start,w.end);
  for (let i=w.start; i<w.end; i++) {
    const l = lessons[i];
    const done = state.completed[l.id];
    const item = button('', () => go(i), !done && i === next ? 'positive' : 'quiet');
    item.append(element('span', String(i-w.start+1),'number'),element('strong',l.title + (i===w.end-1?' · Verdsprøve':'')),
      element('small',done ? done.level === 2 ? '✓ Løyst' : '✓ Med hint' : i===next ? 'Start →' : ''));
    list.append(item);
  }
  const title = element('div','','goal');
  title.append(element('h3',w.name),element('p',w.goal));
  title.append(element('p','Prøv først med støtte, så i ei ny stilling. I siste oppdrag forklarer du òg kvifor.'));
  panel.append(title,list);
  return panel;
}

export function guide(ex, board) {
  const l = ex?.item;
  const hint = ex?.hint || 0;
  const coord = l?.group === 0;
  const target = l?.squares?.find(s => !ex.found.has(s)) || l?.squares?.[0];
  const axis = coord && (hint || ex.done);
  const both = coord && l.squares.length === 1;
  const across = axis && (l.id === 'rad' || (both && (hint >= 3 || ex.done)));
  const along = axis && (l.id === 'line' || (l.id==='h8' && l.transfer) || (both && (hint >= 2 || ex.done)));
  const success = ex?.done;
  const paths = {
    'sjakk-flytt':['e8','e1'], 'sjakk-sla':['e2','e1'], 'sjakk-steng':['e8','e1'],
    bunden:['e8','e2'], 'kort-rokade':['h1','f1'], 'lang-rokade':['a8','d8'],
    'en-passant':['d7','d5'], gaffel:['e7','h6'], bakre:['f7','g7','h7'],
    'slutt-matt':['f7','g7','h7'], 'matt-eller-patt':['g6','g7','h7'],
    italiensk:['e2','d3','f7'], dronninggambit:['d5']
  };
  for (const [sq,{cell}] of board.cells) {
    const col = along && sq[0] === target[0];
    const row = across && sq[1] === target[1];
    const diag = axis && l.id === 'diagonal' && (l.transfer ? sq[0].charCodeAt(0)-96 + Number(sq[1])===9 : sq[0].charCodeAt(0)-96 === +sq[1]);
    const example = hint===1 && !ex.attempt && ((!l.transfer && paths[l.id]?.includes(sq)) || sq===l.origin);
    const found = ex?.found?.has(sq);
    const special = col && row ? 'meet' : col ? 'file' : row ? 'rank' : diag ? 'diagonal' : example ? 'example' : '';
    cell.dataset.guide = special;
    cell.classList.toggle('solved', Boolean(found));
    cell.classList.toggle('missed', sq === ex?.missed && !success);
    const label = found ? 'funnen' : ({file:'line',rank:'rad',meet:'kryss',diagonal:'diagonal',example:'sjå her'})[special];
    if (label) cell.setAttribute('aria-label',cell.getAttribute('aria-label') + ', ' + label);
  }
}
