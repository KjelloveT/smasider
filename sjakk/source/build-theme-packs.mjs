// SPDX-License-Identifier: GPL-3.0-only
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { Game, positionKey } from '../js/game.mjs';
import { forcedMate } from './mate-proof.mjs';

const file = relative => new URL(relative, import.meta.url);
const output = (area, name) => process.env.SJAKK_THEME_OUTPUT ? resolve(process.env.SJAKK_THEME_OUTPUT, name) : file(area + name);
const read = path => readFileSync(file(path), 'utf8');
const csvHeader = read('./puzzles.csv').split('\n')[0];
const settings = [
  ['opning-matt-1', 'Matt frå opninga', 'opening', 1],
  ['bakre-rad-matt-2', 'Matt på bakre rad', 'backRankMate', 2],
  ['offer-matt-2', 'Offer på vegen til matt', 'sacrifice', 2],
  ['kongeangrep-matt-1', 'Kongeangrep · matt i eitt', 'kingsideAttack', 1],
  ['kongeangrep-matt-2', 'Kongeangrep · matt i to', 'kingsideAttack', 2],
  ['midtspel-matt-1', 'Matt i eitt i midtspelet', 'middlegame', 1],
  ['midtspel-matt-2', 'Matt i to i midtspelet', 'middlegame', 2],
  ['sluttspel-matt-1', 'Matt i eitt i sluttspelet', 'endgame', 1],
  ['sluttspel-matt-2', 'Matt i to i sluttspelet', 'endgame', 2]
];
const earlier = ['notter.json', 'notter-ekstra.json'].flatMap(name => JSON.parse(read('../data/' + name)).puzzles);
const seenId = new Set(earlier.map(p => p.id));
const seenPosition = new Set(earlier.map(p => positionKey(new Game(p.fen).chess)));
const candidates = new Map(settings.map(([id]) => [id, { w: [], b: [] }]));
const sources = process.argv[2] ? [process.argv[2]] : settings.map(([id]) => file('./tema/' + id + '.csv'));
for (const input of sources) {
  const lines = createInterface({ input: createReadStream(input), crlfDelay: Infinity });
  for await (const line of lines) {
    const cols = line.split(',');
    const [id, fen, moves, rating, deviation, popularity, plays, themes] = cols;
    if (!/^[a-zA-Z0-9]{5}$/.test(id) || seenId.has(id) || !themes ||
        +deviation > 140 || +popularity < 60 || +plays < 40 || +rating < 650 || +rating > 2400 ||
        Number(fen.split(' ')[4]) > 90) continue;
    const mate = themes.match(/\bmateIn([123])\b/)?.[1];
    if (!mate) continue;
    const tags = themes.split(' ');
    const side = fen.split(' ')[1] === 'w' ? 'b' : 'w';
    for (const [id, , tag, depth] of settings) {
      if (depth === +mate && tags.includes(tag) && (!cols[11] || cols[11] === id)) candidates.get(id)[side].push(cols);
    }
  }
}

const result = [];
for (const [id, title, tag, mate] of settings) {
  const selected = new Map();
  const puzzles = [];
  for (const side of ['w', 'b']) {
    const group = candidates.get(id)[side];
    // Draw from the whole rating range instead of taking the first 1,500 items.
    const bins = Array.from({ length: 7 }, () => []);
    for (const cols of group) bins[Math.min(6, Math.floor((Number(cols[3]) - 650) / 250))].push(cols);
    for (const bin of bins) bin.sort((a, b) => Number(b[6]) - Number(a[6]) || a[0].localeCompare(b[0], 'en'));
    const indexes = bins.map(() => 0);
    let accepted = 0;
    while (accepted < 1500 && bins.some((bin, index) => indexes[index] < bin.length)) {
      for (const [index, bin] of bins.entries()) {
        const row = bin[indexes[index]++];
        if (accepted === 1500 || !row || seenId.has(row[0])) continue;
        const [pid, fen, moves, rating, , , , themes, , opening] = row;
        let game;
        try { game = new Game(fen); } catch { continue; }
        const [setup, ...solution] = moves.split(' ');
        if (!game.move(setup, { study: true }) || game.turn !== side) continue;
        const key = positionKey(game.chess);
        if (seenPosition.has(key) || (mate > 1 && forcedMate(game.chess, mate * 2 - 3, side, false))) continue;
        const tree = forcedMate(game.chess, mate * 2 - 1);
        let branch = tree;
        for (const move of solution) branch = branch?.[move];
        if (!branch || Object.keys(branch).length) continue;
        seenPosition.add(key);
        seenId.add(pid);
        accepted++;
        puzzles.push({ id: pid, fen: game.chess.fen(), mate, rating: +rating, tags: themes.split(' '), tree });
        selected.set(pid, [...row.slice(0, 8), '', opening || '', '', id].join(','));
      }
    }
    if (accepted !== 1500) throw new Error(id + ' ' + side + ': ' + accepted + ' av 1500');
  }
  puzzles.sort((a, b) => a.rating - b.rating || a.id.localeCompare(b.id, 'en'));
  const json = JSON.stringify({ version: 1, puzzles }) + '\n';
  writeFileSync(output('../data/', id + '.json'), json);
  result.push({ id, title, tag, mate, count: puzzles.length, bytes: Buffer.byteLength(json) });
  if (process.argv[2]) {
    const target = output('./', 'tema/' + id + '.csv');
    mkdirSync(dirname(target instanceof URL ? fileURLToPath(target) : target), { recursive: true });
    writeFileSync(target, csvHeader + ',Pack\n' +
      [...selected].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([, row]) => row).join('\n') + '\n');
  }
  console.log(id, puzzles.length, Buffer.byteLength(json));
}
writeFileSync(output('../data/', 'temapakkar.json'), JSON.stringify({ version: 1, packs: result }) + '\n');
