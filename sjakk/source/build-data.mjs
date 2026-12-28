// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync, writeFileSync } from 'node:fs';
import { Game, positionKey } from '../js/game.mjs';
import { indexedOpening, mateTree } from '../js/study.mjs';

const read = relative => readFileSync(new URL(relative, import.meta.url), 'utf8');
const write = (name, data) => writeFileSync(new URL('../data/' + name, import.meta.url), JSON.stringify(data) + '\n');

const openings = [];
for (const eco of 'abcde') {
  for (const row of read(eco + '.tsv').trimEnd().split('\n').slice(1)) {
    openings.push(indexedOpening(...row.split('\t')));
  }
}
write('opningar.json', openings);

const source = process.argv[2] || new URL('puzzles.csv', import.meta.url);
const csv = readFileSync(source, 'utf8').trimEnd().split('\n').slice(1).map(row => row.split(','));
const pools = new Map([[1, []], [2, []]]);
for (const row of csv) {
  const [id, fen, moves, rating, deviation, popularity, plays, tags, , opening] = row;
  const theme = tags?.split(' ');
  const mate = theme?.includes('mateIn1') ? 1 : theme?.includes('mateIn2') ? 2 : 0;
  if (!mate || +deviation > 100 || +popularity < 70 || +plays < 100 || +rating > 1800) continue;
  pools.get(mate).push([id, fen, moves, +rating, theme, opening, +plays]);
}

const puzzles = [];
const selected = [];
const seen = new Set();
for (const [mate, pool] of pools) {
  const counts = { w: 0, b: 0 };
  pool.sort((a, b) => a[3] - b[3] || b[6] - a[6] || a[0].localeCompare(b[0], 'en'));
  for (const [id, fen, moves, rating, tags, opening] of pool) {
    try {
      const [initial, ...solution] = moves.split(' ');
      const start = new Game(fen);
      if (!start.move(initial) || counts[start.turn] >= 75) continue;
      const key = positionKey(start.chess);
      if (seen.has(key) || (mate === 2 && mateTree(start.chess, 1))) continue;
      const tree = mateTree(start.chess, mate * 2 - 1);
      let branch = tree;
      for (const move of solution) branch = branch?.[move];
      if (!branch || Object.keys(branch).length) continue;
      counts[start.turn]++;
      seen.add(key);
      puzzles.push({ id, fen: start.chess.fen(), mate, rating, tags, tree });
      const raw = csv.find(row => row[0] === id);
      selected.push([...raw.slice(0, 8), '', opening || '', ''].join(','));
      if (counts.w === 75 && counts.b === 75) break;
    } catch {
      // The full export contains positions not accepted by the app validator.
    }
  }
  if (counts.w !== 75 || counts.b !== 75) throw new Error('For få validerte nøtter: ' + JSON.stringify(counts));
}
write('notter.json', { version: 1, puzzles });
if (process.argv[2]) {
  writeFileSync(new URL('puzzles.csv', import.meta.url),
    'PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags,DailyDate\n' +
    selected.join('\n') + '\n');
}
console.log(openings.length, 'opningar og', puzzles.length, 'nøtter');
