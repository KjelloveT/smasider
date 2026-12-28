// SPDX-License-Identifier: GPL-3.0-only
import { Game, importGame, resultToken, uci } from './game.mjs';

export class Variations {
  constructor(game) {
    this.source = game;
    this.root = { parent: null, move: null, children: [], ply: 0, id: 0 };
    this.main = [this.root];
    this.count = 1;
    for (const move of game.line) this.main.push(this.add(this.main.at(-1), move));
  }

  add(parent, move) {
    const existing = parent.children.find(child => uci(child.move) === uci(move));
    if (existing) return existing;
    if (this.count >= 2500 || parent.ply >= 600) throw new Error('Varianttreet er fullt.');
    const child = { parent, move, children: [], ply: parent.ply + 1, id: this.count++ };
    parent.children.push(child);
    return child;
  }

  gameAt(node) {
    const moves = [];
    for (let current = node; current.parent; current = current.parent) moves.push(current.move);
    const game = new Game(this.source.start);
    for (const move of moves.reverse()) game.move(uci(move), { study: true });
    if (node === this.main.at(-1)) game.adjudication = this.source.adjudication;
    return game;
  }

  exportPgn() {
    const fenHeader = this.source.exportPgn().split('\n').filter(line => /^\[(SetUp|FEN) /.test(line));
    let terminal = this.root;
    while (terminal.children.length) terminal = terminal.children[0];
    const end = this.gameAt(terminal).result;
    const result = end ? resultToken(end.winner) : '*';
    const tokens = [];
    const write = (node, siblings, numbered = true) => {
      if (!node) return;
      const [,,, , , turnNumber] = node.move.before.split(' ');
      if (node.move.color === 'w' || numbered) tokens.push(turnNumber + (node.move.color === 'w' ? '.' : '...'));
      tokens.push(node.move.san);
      if (siblings) {
        for (const alt of node.parent.children) {
          if (alt === node) continue;
          tokens.push('(');
          write(alt, false);
          tokens.push(')');
        }
      }
      write(node.children[0], true, siblings && node.parent.children.length > 1);
    };
    write(this.root.children[0], true);
    tokens.push(result);
    return [...fenHeader, '[Result "' + result + '"]', '', tokens.join(' '), ''].join('\n');
  }
}

export function importVariations(text, source = importGame(text).game) {
  const tree = new Variations(source);
  const movetext = text.replace(/^\s*\[[^\r\n]*(?:\r?\n|$)/gm, '').replace(/\{[^}]*\}|;[^\r\n]*|\$\d+/g, ' ');
  const tokens = movetext.match(/\(|\)|[^\s()]+/g) || [];
  const stack = [];
  let node = tree.root;
  let game = tree.gameAt(node);
  for (let token of tokens) {
    if (token === '(') {
      if (!node.parent || stack.length >= 12) throw new Error('PGN-greina manglar eit gyldig utgangspunkt.');
      stack.push(node);
      node = node.parent;
      game = tree.gameAt(node);
      continue;
    }
    if (token === ')') {
      if (!stack.length) throw new Error('PGN-greina manglar parentes.');
      node = stack.pop();
      game = tree.gameAt(node);
      continue;
    }
    token = token.replace(/^\d+\.+/, '').replace(/[!?]+$/, '');
    if (!token || token === '...' || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)) continue;
    const move = game.move(token, { study: true });
    if (!move) throw new Error('Ugyldig trekk i PGN-greina: ' + token);
    node = tree.add(node, move);
  }
  if (stack.length) throw new Error('Ei PGN-grein er ufullstendig.');
  return tree;
}
