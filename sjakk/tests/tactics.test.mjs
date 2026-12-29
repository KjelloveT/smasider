// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Exercise, makeRound } from '../js/exercises.mjs';
import { Game, positionKey, uci } from '../js/game.mjs';

const data = file => readFileSync(new URL('../data/' + file, import.meta.url), 'utf8');
const { packs } = JSON.parse(data('taktikkpakkar.json'));
const all = packs.flatMap(pack => JSON.parse(data(pack.id + '.json')).puzzles.map(item => ({ ...item, theme: pack.tag })));

test('108 ulike taktikkoppgåver: kjeldeline, begge fargar, begge lengder og lovlege greiner', () => {
  const ids = new Set(), positions = new Set();
  let choices = 0, replies = 0;
  for (const pack of packs) {
    const json = data(pack.id + '.json');
    assert.equal(Buffer.byteLength(json), pack.bytes);
    const puzzles = JSON.parse(json).puzzles;
    const lines = readFileSync(new URL('../source/taktikk/' + pack.id + '.csv', import.meta.url), 'utf8')
      .trim().split('\n').slice(1);
    assert.equal(puzzles.length, 12);
    assert.equal(lines.length, puzzles.length);
    assert.deepEqual([...new Set(puzzles.map(item => item.length))].sort(), [3, 5]);
    const sides = { w: 0, b: 0 };
    for (const [i, item] of puzzles.entries()) {
      const [id, fen, moves, rating, , , , tags] = lines[i].split(',');
      assert.equal(id, item.id);
      assert.equal(Number(rating), item.rating);
      assert.deepEqual(item.tags, tags.split(' '));
      assert(item.tags.includes(pack.tag));
      assert(!ids.has(id));
      ids.add(id);
      const [setup, ...official] = moves.split(' ');
      const game = new Game(fen);
      assert(game.move(setup, { study: true }));
      assert.equal(game.chess.fen(), item.fen);
      const key = positionKey(game.chess);
      assert(!positions.has(key));
      positions.add(key);
      sides[game.turn]++;
      let path = item.tree;
      for (const move of official) {
        assert(Object.hasOwn(path, move), id + ': ' + move);
        path = path[move];
      }
      function check(position, tree, ply) {
        const moves = Object.entries(tree);
        if (ply === item.length) { assert.equal(moves.length, 0); return; }
        assert(moves.length, id);
        if (moves.length > 1) {
          if (ply % 2) replies++;
          else choices++;
        }
        for (const [move, nextTree] of moves) {
          const next = new Game(position.chess.fen());
          assert(next.move(move, { study: true }), id + ': ' + move);
          assert(!next.chess.isCheckmate(), id);
          check(next, nextTree, ply + 1);
        }
      }
      check(game, item.tree, 0);
    }
    assert.deepEqual(sides, { w: 6, b: 6 });
  }
  assert.equal(ids.size, 108);
  assert(choices >= 10);
  assert(replies >= 40);
});

test('Alternativt trekk er godteke, motspel varierer, og uprøvd lovleg trekk får nøytral respons', () => {
  const item = all.find(item => item.id === '03Feb');
  const answers = Object.keys(item.tree);
  assert.deepEqual(answers, ['g5f4', 'e5f4']);
  for (const move of answers) assert.match(new Exercise(item).move(move), /^Godt trekk/);
  const variant = all.find(item => Object.values(item.tree).some(replies => Object.keys(replies).length > 1));
  const opening = Object.keys(variant.tree).find(move => Object.keys(variant.tree[move]).length > 1);
  const memory = new Map(), seen = new Set();
  for (let i = 0; i < 2; i++) {
    const play = new Exercise(variant, false, memory);
    play.move(opening);
    seen.add(uci(play.game.line.at(-1)));
    while (!play.done) play.move(play.answers()[0]);
    assert.equal(play.game.line.length, variant.length);
  }
  assert.equal(seen.size, 2);
  const attempt = new Exercise(item);
  const fen = attempt.game.chess.fen();
  assert.match(attempt.move(attempt.game.legal.map(uci).find(move => !answers.includes(move))), /lovlege trekket er utanfor/);
  assert.equal(attempt.game.chess.fen(), fen);
});

test('Blanda gjev med både matt og taktikk sjølv med tre forfalne mattnøtter', () => {
  const mate = JSON.parse(data('notter.json')).puzzles;
  const completed = Object.fromEntries(mate.slice(0, 8).map(item => [item.id, { due: 1 }]));
  const round = makeRound([...mate, ...all], 0, '', completed);
  assert.equal(round.length, mate.length+all.length);
  assert.deepEqual(round.slice(0, 3), mate.slice(0, 3));
  assert(round.some(item => !item.mate));
});
