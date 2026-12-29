// SPDX-License-Identifier: GPL-3.0-only
import { Chess } from '../../_libs/chess-js-1.4.0/chess.mjs';
import { Game, positionKey, uci } from './game.mjs';

export function mateTree(chess, depth, solvingSide = chess.turn()) {
  if (chess.isCheckmate()) return chess.turn() !== solvingSide ? {} : null;
  if (depth <= 0) return null;
  const attacker = chess.turn() === solvingSide;
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return null;
  if (depth === 1 && attacker) {
    const mates = moves.filter(move => move.san.endsWith('#'));
    return mates.length ? Object.fromEntries(mates.map(move => [uci(move), {}])) : null;
  }
  const tree = {};
  for (const move of moves) {
    chess.move(move);
    const branch = mateTree(chess, depth - 1, solvingSide);
    chess.undo();
    if (!branch && !attacker) return null;
    if (branch) tree[uci(move)] = branch;
  }
  return Object.keys(tree).length ? tree : null;
}

export async function loadData(name) {
  const response = await fetch(new URL('../data/' + name, import.meta.url));
  if (!response.ok) throw new Error('Innhaldet manglar. Prøv ei ny innlasting.');
  const mime = (response.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (mime !== 'application/json') throw new Error('Nøtte- eller opningsfila kom i feil format.');
  return response.json();
}

export function openingIndex(rows) {
  const byPosition = new Map();
  for (const [eco, name, moves, key] of rows) {
    if (!byPosition.has(key)) byPosition.set(key, []);
    byPosition.get(key).push({ eco, name, moves });
  }
  return byPosition;
}

export function openingMatch(index, game, limit = game.line.length) {
  for (let ply = limit; ply > 0; ply--) {
    const matches = index.get(game.keys[ply]);
    if (!matches?.length) continue;
    const exact = matches.find(row => row.moves.length === ply &&
      row.moves.every((move, i) => move === uci(game.line[i])));
    return { ...(exact || matches[0]), transposed: !exact, earlier: ply !== limit };
  }
  return null;
}

export function previewMove(game, move) {
  const chess = new Chess(game.chess.fen());
  return chess.move(move);
}

export function previewOpening(moves) {
  const game = new Game();
  for (const move of moves) game.move(move, { study: true });
  return game;
}

export function indexedOpening(eco, name, pgn) {
  const chess = new Chess();
  chess.loadPgn(pgn, { strict: true });
  return [eco, name, chess.history({ verbose: true }).map(uci), positionKey(chess)];
}
