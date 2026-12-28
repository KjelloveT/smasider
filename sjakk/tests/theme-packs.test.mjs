// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, positionKey, uci } from '../js/game.mjs';
import { mateTree } from '../js/study.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const data = filename => JSON.parse(read('../data/' + filename + '.json'));

test('30 000 ulike og spelbare mattnøtter med alle lovlege motspel', () => {
  const base = [...data('notter').puzzles, ...data('notter-ekstra').puzzles];
  const catalog = data('temapakkar').packs;
  const ids = new Set(base.map(p => p.id));
  const positions = new Set(base.map(p => positionKey(new Game(p.fen).chess)));
  assert.equal(catalog.length, 9);
  for (const [pack, entry] of catalog.entries()) {
    const rows = new Map(read('../source/tema/' + entry.id + '.csv').trimEnd().split('\n').slice(1)
      .map(row => row.split(',')).map(row => [row[0], row]));
    assert.equal(rows.size, 3000);
    const { puzzles, version } = data(entry.id);
    assert.equal(version, 1);
    assert.equal(entry.count, 3000);
    assert.equal(puzzles.length, entry.count);
    assert.equal(entry.bytes, Buffer.byteLength(read('../data/' + entry.id + '.json')));
    const sides = { w: 0, b: 0 };
    for (const [index, item] of puzzles.entries()) {
      assert(!ids.has(item.id), item.id);
      ids.add(item.id);
      const [, fen, moves, rating, , , , tags, url, , , bucket] = rows.get(item.id);
      assert.equal(bucket, entry.id, item.id);
      assert.equal(url, '', item.id);
      assert.equal(item.mate, entry.mate, item.id);
      assert.equal(item.rating, +rating, item.id);
      assert(tags.split(' ').includes(entry.tag), item.id);
      const [setup, ...sample] = moves.split(' ');
      const game = new Game(fen);
      assert(game.move(setup, { study: true }), item.id);
      assert.equal(game.chess.fen(), item.fen, item.id);
      const key = positionKey(game.chess);
      assert(!positions.has(key), item.id);
      positions.add(key);
      sides[game.turn]++;
      const limit = item.mate * 2 - 1;
      const check = (node, ply) => {
        const choices = Object.keys(node);
        if (!choices.length) {
          assert(ply <= limit && ply % 2 === 1 && game.chess.isCheckmate(), item.id);
          return;
        }
        assert(ply < limit, item.id);
        if (ply % 2) assert.deepEqual(choices.sort(), game.legal.map(uci).sort(), item.id);
        for (const [move, next] of Object.entries(node)) {
          assert(game.move(move, { study: true }), item.id + ' ' + move);
          check(next, ply + 1);
          game.undo();
        }
      };
      check(item.tree, 0);
      let branch = item.tree;
      for (const move of sample) {
        branch = branch[move];
        assert(branch, item.id);
      }
      assert.equal(Object.keys(branch).length, 0, item.id);
      if (index % 397 === pack) {
        assert.deepEqual(mateTree(game.chess, limit), item.tree, item.id);
        if (item.mate === 2) assert.equal(mateTree(game.chess, 1), null, item.id);
      }
    }
    assert.deepEqual(sides, { w: 1500, b: 1500 });
  }
  assert.equal(ids.size, 30000);
  assert.equal(positions.size, 30000);
});
