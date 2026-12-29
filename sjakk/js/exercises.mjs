// SPDX-License-Identifier: GPL-3.0-only
import { Game, nameMove, sideName, uci } from './game.mjs';
import { lessonFen, lessonMoveCorrect } from './lessons.mjs';
import { orderPuzzles } from './progress.mjs';

const tactics = {
  material: ['Vinn materiell. Rekn med det sterkaste motspelet.',
    'Samanlikn slag, sjakkar og trugsmål. Kva kan motstandaren slå att?',
    'Du vinn materiell i denne greina, også etter eit gjenslag.'],
  defend: ['Finn eit forsvar. Hald stillinga mot det sterkaste svaret.',
    'Kva trugar motstandaren? Sjekk vern, avbyte og mottrugsmål.',
    'Forsvaret held stand i den prøvde greina.'],
  advantage: ['Finn ei sterk fortsetjing i sluttspelet.',
    'Sjå etter aktive brikker, fribønder og ruter kongen kan bruke.',
    'Du held på ein klar fordel i den prøvde greina.']
};

export class Exercise {
  constructor(item, teacher = false, replies = new Map()) {
    this.item = item;
    this.game = item.diagram ? null : new Game(item.mate ? item.fen : lessonFen(item));
    this.diagram = item.diagram;
    this.found = new Set();
    this.tree = item.tree;
    this.hint = 0;
    this.marks = [];
    this.arrow = [];
    this.done = false;
    this.teacher = teacher;
    this.replies = replies;
    this.reply = '';
  }

  get prompt() {
    if (this.item.prompt) return this.item.prompt;
    if (this.item.goal && this.tree) return tactics[this.item.goal][0];
    return sideName(this.game.turn) + ' trekkjer. Set matt ' + (this.item.mate === 1 ? 'i eitt trekk.' : 'innan to trekk.');
  }

  answers() {
    if (this.tree) return Object.keys(this.tree);
    return this.game?.legal.map(uci).filter(move => lessonMoveCorrect(this.item, this.game, move)) || [];
  }

  choose(square) {
    if (this.done) return '';
    this.missed = '';
    if (this.item.id === 'snu' && !this.flipped) return 'Snu brettet fyrst. Finn så ' + this.item.squares[0] + '.';
    if (!this.item.squares.includes(square)) {
      this.missed = square;
      if (this.item.group === 0 && this.item.squares.length === 1) {
        const [f,r] = this.item.squares[0];
        const lead = square[0] === f ? 'Rett line! Følg henne til rad ' + r :
          square[1] === r ? 'Rett rad! Følg henne til ' + f + '-lina' :
          'Finn ' + f + ' nedst og ' + r + ' langs sida';
        return 'Du valde ' + square + '. ' + lead + '. Prøv att.';
      }
      if (this.item.id === 'springar-midten' && square === 'e5') {
        this.arrow = ['d4', 'e5'];
        return 'Frå d4 til e5 er det eitt steg bort og eitt opp. Springaren treng to steg den eine vegen. Prøv ei anna rute.';
      }
      return square + ' passar ikkje her. ' + this.item.hint;
    }
    if (this.found.has(square)) return square + ' er alt merkt.';
    this.arrow = [];
    this.found.add(square);
    this.done = this.found.size === this.item.squares.length;
    return this.done ? this.item.reason : square + ' passar. ' + this.found.size + ' av ' + this.item.squares.length + ' funne.';
  }

  move(notation) {
    if (this.done) return '';
    const move = this.game.legal.find(candidate => uci(candidate) === notation);
    if (!move) return 'Det trekket er ulovleg i denne stillinga.';
    const answer = this.answers().includes(notation);
    if (!answer) {
      this.attempt = this.game.at(this.game.line.length);
      this.attempt.move(notation);
      if (this.attempt.chess.isStalemate()) return 'Patt. ' + sideName(this.attempt.turn) + ' har ingen lovlege trekk. Står kongen i sjakk? Prøv att.';
      return nameMove(move) + '. ' + (this.item.mate
        ? 'Det finst ei redning etter dette trekket. Sjå etter ei anna sjakk eller bruk eit hint.'
        : this.tree
          ? 'Dette lovlege trekket er utanfor dei kontrollerte greinene. ' + tactics[this.item.goal][1]
          : this.item.hint);
    }
    this.attempt = null;
    this.arrow = [];
    this.game.move(notation);
    this.marks = [];
    this.hint = 0;
    if (!this.tree) {
      this.done = true;
      return this.item.id === 'matt-eller-patt' && notation === 'f7g7'
        ? this.item.reason + ' Kongen på g6 vernar dronninga på g7.' : this.item.reason;
    }
    this.tree = this.tree[notation];
    if (this.game.chess.isCheckmate()) {
      this.done = true;
      return 'Sjakk matt. Kongen kan korkje flytte til ei trygg rute, slå brikka som gjev sjakk eller stengje for sjakken.';
    }
    const replies = Object.keys(this.tree);
    if (!replies.length) {
      this.done = true;
      return tactics[this.item.goal][2];
    }
    const key = this.game.chess.fen();
    const visits = this.replies.get(key) || 0;
    const response = replies[visits % replies.length];
    this.replies.set(key, visits + 1);
    const reply = this.game.move(response);
    this.tree = this.tree[response];
    return 'Godt trekk. ' + sideName(reply.color) + ' svarar med ' + nameMove(reply) +
      (this.item.mate ? '. Finn matt no.' : '. Vurder stillinga på nytt før du held fram.');
  }

  help() {
    if (this.done) return '';
    if (this.item.id === 'snu' && !this.flipped) return 'Snu brettet før du vel ruta.';
    this.missed = ''; this.arrow = []; this.marks = [];
    const squares = this.item.squares?.filter(square => !this.found.has(square));
    const answer = this.answers()[0];
    this.hint = Math.min(4, this.hint + 1);
    this.attempt = null;
    if (this.hint === 1 && this.item.id === 'snu') return 'Finn c og 6 langs kanten. No ligg a-lina til høgre.';
    if (this.hint === 1) return this.item.hint || tactics[this.item.goal]?.[1] || 'Kvar kan du gje sjakk? Sjekk også kva fluktruter kongen har.';
    const target = squares?.[0] || answer?.slice(2, 4);
    if (!target) return '';
    if (!answer) {
      if (this.item.id === 'springar-midten' && this.hint === 2) {
        this.arrow = ['d4', 'd6'];
        return 'Følg pila frå d4 til d6. Ho viser to steg mot rad 6. Kvar kjem du om du går eitt steg til sida?';
      }
      if (this.item.id === 'springar-midten' && this.hint === 3) {
        this.marks = ['c6', 'e6'];
        return 'Eitt steg til sida frå d6 gjev c6 eller e6. Du kan òg starte hoppet i andre retningar.';
      }
      if (this.hint === 2 && this.item.origin) {
        this.marks = [this.item.origin];
        return 'Start på den markerte ruta, ' + this.item.origin + '. ' + this.item.hint;
      }
      if (this.hint === 2) {
        if (this.item.id === 'rad') return 'Følg den prikka rada med talet 3. Finn b til e.';
        if (this.item.id === 'diagonal') return 'Sjå på den skrå stripa. Start på b2 og stopp på e5.';
        if (this.item.id === 'line') return 'Følg den stripa f-lina frå rad 2 til rad 5.';
        return 'Sjå i den stripa lina med bokstaven ' + target[0] + '.';
      }
      if (this.hint === 3 && this.item.squares.length === 1)
        return 'Følg ' + target[0] + '-lina og rad ' + target[1] + '. Dei møtest i ringen på ' + target + '.';
      this.marks = [target];
      if (this.hint === 3) return 'Prøv den markerte ruta, ' + target + '.';
      return 'Døme på éi rute. ' + this.choose(target);
    }
    if (this.hint === 2) {
      this.marks = [target];
      return 'Undersøk den markerte ruta ' + target + '.';
    }
    this.marks = [answer.slice(0, 2), target];
    this.arrow = this.hint === 3 ? this.marks : [];
    if (this.hint === 3) return 'Sjå frå ' + answer.slice(0, 2) + ' mot ' + target + '.';
    this.usedHint = true;
    return 'Slik kan du gjere det. ' + this.move(answer);
  }
}

export function makeRound(puzzles, goal, side, completed = {}) {
  const available = puzzles.filter(item =>
    (goal === 'tactics' ? !item.mate : !goal || item.mate === goal) &&
    (!side || item.fen.split(' ')[1] === side));
  const { due, new: fresh } = orderPuzzles(available, completed);
  const round = due.slice(0, 3);
  const seen = new Set(round.map(item => item.id));
  const group = item => item.mate || item.theme || item.goal;
  const groups = new Set(round.map(group));
  const mix = !goal && available.some(item => item.mate) && available.some(item => !item.mate);
  const sample = predicate => {
    const eligible = item => !seen.has(item.id) && predicate(item);
    const unseen = fresh.filter(eligible);
    const pool = unseen.length ? unseen : available.filter(eligible);
    if (!pool.length) return false;
    const item = pool[Math.floor(Math.random() * pool.length)];
    round.push(item);
    seen.add(item.id);
    groups.add(group(item));
    return true;
  };
  if (mix) {
    if (!round.some(item => item.mate)) sample(item => Boolean(item.mate));
    if (!round.some(item => !item.mate)) sample(item => !item.mate);
  }
  while (round.length < Math.min(5, available.length)) {
    if (!sample(item => !groups.has(group(item))) && !sample(() => true)) break;
  }
  return round;
}
