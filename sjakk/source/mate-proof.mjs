// SPDX-License-Identifier: GPL-3.0-only
// The build adapter uses the 0x88 move representation in pinned chess.js 1.4.0.
// The app and content replay use the public, independent SAN/UCI interface.
function square(index) {
  return 'abcdefgh'[index & 7] + (8 - (index >> 4));
}
const notation = move => square(move.from) + square(move.to) + (move.promotion || '');

export function forcedMate(chess, depth, solver = chess.turn(), all = true) {
  const cache = Array.from({ length: depth + 1 }, () => new Map());
  function solve(left) {
    const attack = chess.turn() === solver;
    const key = chess._hash;
    if (cache[left].has(key)) return cache[left].get(key);
    let wins;
    if (!left) {
      wins = !attack && chess.isCheckmate();
    } else {
      const moves = chess._moves();
      if (!moves.length) wins = !attack && chess.isCheck();
      else {
        wins = !attack;
        for (const move of moves) {
          chess._makeMove(move);
          const win = solve(left - 1);
          chess._undoMove();
          if (win === attack) { wins = attack; break; }
        }
      }
    }
    cache[left].set(key, wins);
    return wins;
  }
  function expand(left) {
    const branches = {};
    if (!left) return branches;
    for (const move of chess._moves()) {
      chess._makeMove(move);
      if (solve(left - 1)) branches[notation(move)] = expand(left - 1);
      chess._undoMove();
    }
    return branches;
  }
  return solve(depth) ? (all ? expand(depth) : {}) : null;
}
