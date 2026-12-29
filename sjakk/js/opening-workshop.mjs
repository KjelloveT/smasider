// SPDX-License-Identifier: GPL-3.0-only
import { Game, nameMove, positionKey, uci } from './game.mjs';
import { openingGroupName, repertoire } from './opening-repertoire.mjs';

export function workshopMatches(query, category = '') {
  const words = query.toLowerCase().trim().split(/\s+/);
  return repertoire.filter(entry => {
    if (category && entry.category !== category) return false;
    const search = [entry.name, entry.aliases, entry.eco, entry.level, ...entry.lines.flatMap(line =>
      [line.name, openingGroupName(line), ...line.source || []])].join(' ').toLowerCase();
    return words.every(word => search.includes(word));
  });
}

export function evidenceFor(entry, book) {
  return entry.lines.map(line => {
    const path = [...entry.start, ...line.moves];
    const matches = ([, , moves]) => path.every((move, i) => move === moves[i]);
    const row = line.source
      ? book.find(candidate => candidate[0] === line.source[0] && candidate[1] === line.source[1] && matches(candidate))
      : book.find(matches);
    return { ...line, reference: row ? { eco: row[0], title: row[1] } : null };
  });
}

const keyOf = game => positionKey(game.chess) + '|' + game.line.length;
export function buildRepertoire(entry, scope = '', book = []) {
  const index = new Map();
  const add = (game, path) => {
    const key = keyOf(game);
    if (!index.has(key)) index.set(key, { paths: new Set(), next: new Map() });
    const node = index.get(key);
    node.paths.add(path);
    return node;
  };
  const refs = evidenceFor(entry, book);
  for (const line of refs) {
    if ((scope && scope !== line.group) || (book.length && !line.reference)) continue;
    const game = new Game();
    const path = entry.start.slice();
    for (const move of path) {
      if (!game.move(move, { study: true })) throw new Error(entry.name + ' har eit ugyldig starttrekk.');
    }
    for (const move of line.moves) {
      const parent = add(game, path.join(' '));
      const detail = game.move(move, { study: true });
      if (!detail) throw new Error(entry.name + ' har eit ugyldig teoritrekk: ' + move);
      path.push(move);
      add(game, path.join(' '));
      const edge = parent.next.get(move) || { move, san: detail.san, labels: new Set(), references: new Set() };
      edge.labels.add(line.name);
      if (line.reference) edge.references.add(line.reference.eco);
      parent.next.set(move, edge);
    }
  }
  return { index, refs };
}

const letters = { N: 'S', B: 'L', R: 'T', Q: 'D' };
export function workshopNotation(san) {
  const local = san.replace(/(^|=)([NBRQ])/g, (_, prefix, piece) => prefix + letters[piece]);
  return local === san ? san : san + ' (' + local + ')';
}

export class WorkshopRound {
  constructor(entry, { side, scope = '', length = 3, memory = new Map(), book = [], preview = false, seed = 0 }) {
    this.entry = entry;
    this.item = { id: 'opning-' + entry.id + '-' + side + (scope ? '-' + scope : ''), title: entry.name };
    this.side = side;
    this.length = length;
    this.memory = memory;
    this.seed = seed;
    this.preview = preview;
    this.game = new Game();
    this.found = new Set();
    this.hint = 0;
    this.marks = [];
    this.usedHint = false;
    this.answers = 0;
    this.replies = [];
    this.reachedTransposition = false;
    this.done = false;
    for (const move of entry.start) this.game.move(move, { study: true });
    this.book = buildRepertoire(entry, scope, book);
    if (preview) this.arrow = [entry.key.slice(0, 2), entry.key.slice(2)];
    else this.reply();
  }

  get node() { return this.book.index.get(keyOf(this.game)); }
  get prompt() {
    if (this.preview) return this.entry.idea;
    if (this.done) return this.answers < this.length && !this.options().length
      ? 'Her sluttar boklina. Kva plan har kvar side i stillinga?'
      : 'Repetisjonen er ferdig. Kva ville kvar side oppnå?';
    return this.answers ? 'Korleis vil du svare? Prøv eit trekk frå opninga.' : 'Spel det første trekket ditt. Bruk hint om du står fast.';
  }

  options() { return [...(this.node?.next.values() || [])]; }

  reply() {
    if (this.game.turn === this.side) return;
    const options = this.options();
    if (!options.length) { this.done = true; return; }
    const key = keyOf(this.game);
    const visits = this.memory.get(key) ?? this.seed;
    this.memory.set(key, visits + 1);
    const edge = options[visits % options.length];
    const move = this.game.move(edge.move, { study: true });
    this.replies.push({ ...edge, color: move.color, explanation: this.explain(edge, move) });
    this.arrow = [move.from, move.to];
    this.reachedTransposition ||= (this.node?.paths.size || 0) > 1;
    this.done = !this.options().length;
  }

  explain(edge, move) {
    if(this.entry.id==='italiensk' && this.game.line.length===6) {
      if(edge.move==='f8c5') return 'Giuoco Piano. Løparen på c5 pressar f2.';
      if(edge.move==='g8f6') return 'Forsvaret med to springarar. Springaren på f6 trugar e4.';
    }
    if(this.entry.id==='dronninggambit' && this.game.line.length===4) {
      const replies={
        c7c6:'Svart flyttar bonden frå c7 til c6 og støttar d5.',
        e7e6:'Svart flyttar bonden frå e7 til e6 og støttar d5.',
        d5c4:'Svart tek den kvite bonden på c4 med bonden frå d5.',
        b8c6:'Chigorin. Springaren på c6 angrip d4.',
        e7e5:'Albin-motgambit. Bonden på e5 angrip d4.'
      };
      if(replies[edge.move]) return replies[edge.move];
    }
    const explanation=this.entry.moves[edge.move];
    return !explanation || explanation.split('. ')[0].length<14 || explanation.split('. ')[0].length>98
      ? (move.color==='w'?'Kvit':'Svart')+' · '+nameMove(move)+'.'
      : explanation.split('. ')[0].replace(/\.$/,'')+'.';
  }

  move(notation) {
    if (this.done || this.preview || this.game.turn !== this.side) return '';
    const choices = this.options();
    const edge = choices.find(choice => choice.move === notation);
    if (!edge) {
      this.usedHint = true;
      const path = this.game.line.slice(this.entry.start.length).map(uci).join(' ');
      const trap = this.entry.traps?.find(([sequence, move]) => sequence === path && move === notation);
      if (trap) return 'Fallgruve. ' + trap[2];
      return 'Lovleg trekksforslag utanfor denne teoripakka. Prøv eit dokumentert alternativ her, eller undersøk trekket i analysen.';
    }
    const move = this.game.move(notation, { study: true });
    this.answers++;
    this.hint = 0;
    this.marks = [];
    this.arrow = [];
    this.reachedTransposition ||= (this.node?.paths.size || 0) > 1;
    const repliesBefore = this.replies.length;
    if (this.answers < this.length) this.reply();
    else this.done = true;
    if (!this.options().length) this.done = true;
    const reply = this.replies.length > repliesBefore ? this.replies.at(-1) : null;
    this.marks=[move.from,move.to];
    if(this.entry.id==='dronninggambit' && notation==='c2c4' && ['c7c6','e7e6'].includes(reply?.move)) this.marks.push('d5');
    if(!reply) this.arrow=[move.from,move.to];
    const praise=this.entry.id==='dronninggambit' && notation==='c2c4'
      ? 'Du pressar bonden på d5.' : this.explain(edge,move);
    return 'Bra! '+praise+(reply?'\n'+reply.explanation:'');
  }

  help() {
    if (this.preview || this.done) return '';
    this.hint = Math.min(4, this.hint + 1);
    this.usedHint = true;
    const options = this.options();
    if (this.hint === 1) {
      const sequence = this.game.line.slice(this.entry.start.length).map(uci).join(' ');
      return this.entry.positions?.[sequence] ?? (this.replies.length && this.game.line.at(-1)?.color !== this.side
        ? this.replies.at(-1).explanation + ' Kva kan di side oppnå no?'
        : this.side === 'w' ? this.entry.white : this.entry.black);
    }
    if (this.hint === 2) {
      this.marks = [...new Set(options.map(edge => edge.move.slice(0, 2)))];
      return 'Sjå på brikkene som er markerte. Kva ruter arbeidar dei mot?';
    }
    if (this.hint === 3) {
      const move = options[0].move;
      this.arrow = [move.slice(0, 2), move.slice(2)];
      return 'Pila viser eitt mogleg trekk. Prøv å seie kva det oppnår.';
    }
    return options.map(edge => workshopNotation(edge.san) + ' · ' +
      this.explain(edge, this.game.legal.find(move => uci(move) === edge.move))).join(' ');
  }
}
