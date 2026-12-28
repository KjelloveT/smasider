// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync, writeFileSync } from 'node:fs';
import { Game, positionKey } from '../js/game.mjs';
import { mateTree } from '../js/study.mjs';

const here = relative => new URL(relative, import.meta.url);
const read = file => readFileSync(file, 'utf8');
const header = read(here('puzzles.csv')).split('\n')[0];
const base = JSON.parse(read(here('../data/notter.json'))).puzzles;
const seenId = new Set(base.map(item => item.id));
const seenFen = new Set(base.map(item => positionKey(new Game(item.fen).chess)));
const pool = new Map();
for (const row of read(process.argv[2] || here('puzzles-extra.csv')).trimEnd().split('\n').slice(1)) {
  const columns = row.split(',');
  const [id, fen, moves, grade, deviation, popularity, plays, rawTags] = columns;
  if (seenId.has(id) || !rawTags || +deviation > 125 || +popularity < 60 || +plays < 50 || +grade > 2200) continue;
  const tags = rawTags.split(' ');
  const mate = tags.includes('mateIn1') ? 1 : tags.includes('mateIn2') ? 2 : 0;
  if (!mate) continue;
  const side = fen.split(' ')[1] === 'w' ? 'b' : 'w';
  const key = mate + side;
  if (!pool.has(key)) pool.set(key, []);
  pool.get(key).push({ id, fen, moves, mate, rating: +grade, tags, plays: +plays, columns });
}

const puzzles = [];
const selected = [];
for (const key of ['1w','1b','2w','2b']) {
  const rows = pool.get(key) || [];
  // Alternate rating groups before taking another position from one group.
  const buckets = Array.from({ length: 6 }, (_, index) => rows
    .filter(item => Math.max(0, Math.min(5, Math.floor((item.rating - 800) / 210))) === index)
    .sort((a, b) => b.plays - a.plays || a.id.localeCompare(b.id, 'en')));
  let quota = 675;
  while (quota && buckets.some(bucket => bucket.length)) {
    for (const bucket of buckets) {
      if (!quota || !bucket.length) continue;
      const { id, fen, moves, mate, rating, tags, columns } = bucket.shift();
      let game;
      try { game = new Game(fen); } catch { continue; }
      const [first, ...line] = moves.split(' ');
      if (!game.move(first)) continue;
      const position = positionKey(game.chess);
      if (seenFen.has(position) || (mate === 2 && mateTree(game.chess, 1))) continue;
      const tree = mateTree(game.chess, mate * 2 - 1);
      let branch = tree;
      for (const move of line) branch = branch?.[move];
      if (!branch || Object.keys(branch).length) continue;
      seenFen.add(position);
      puzzles.push({ id, fen: game.chess.fen(), mate, rating, tags, tree });
      selected.push([...columns.slice(0, 8), '', columns[9] || '', ''].join(','));
      quota--;
    }
  }
  if (quota) throw new Error('Manglar ' + quota + ' oppgåver i ' + key + '. Pool: ' + rows.length);
  console.log(key, puzzles.length);
}
puzzles.sort((a, b) => a.mate - b.mate ||
  a.fen.split(' ')[1].localeCompare(b.fen.split(' ')[1], 'en') ||
  a.rating - b.rating || a.id.localeCompare(b.id, 'en'));
selected.sort((a, b) => a.slice(0, 5).localeCompare(b.slice(0, 5), 'en'));
writeFileSync(here('../data/notter-ekstra.json'), JSON.stringify({ version: 1, puzzles }) + '\n');
if (process.argv[2]) writeFileSync(here('puzzles-extra.csv'), header + '\n' + selected.join('\n') + '\n');
