// SPDX-License-Identifier: GPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, uci } from '../js/game.mjs';
import { Exercise } from '../js/exercises.mjs';
import { deeperPositions, openingCourses, OpeningExercise } from '../js/training.mjs';
import { importVariations } from '../js/variations.mjs';
import { findTurningPoints, samplePlies } from '../js/turning-points.mjs';
import { mateTree } from '../js/study.mjs';
import { forcedMate } from '../source/mate-proof.mjs';

test('Opningsøvingar frå begge sider og alle strategisvar er lovlege', () => {
  assert.deepEqual(openingCourses.map(item => item.side).sort(), ['b','b','b','w','w','w']);
  for (const course of openingCourses) {
    const exercise = new OpeningExercise(course);
    assert.equal(exercise.game.turn, course.side, course.id);
    for (const turn of course.turns) {
      assert(exercise.game.legal.some(move => uci(move) === turn.answer), course.id + ': ' + turn.answer);
      exercise.move(turn.answer);
      if (turn.reply) assert.equal(uci(exercise.game.line.at(-1)), turn.reply);
    }
    assert(exercise.done, course.id);
  }
  for (const item of deeperPositions) {
    const game = new Game(item.fen);
    for (const move of item.goal) assert(game.legal.some(candidate => uci(candidate) === move), item.id + ': ' + move);
    const exercise = new Exercise(item);
    exercise.move(item.goal[0]);
    assert(exercise.done, item.id);
  }
  const promotion = new Game(deeperPositions.find(item => item.id === 'unngaa-patt-tarn').fen);
  assert(promotion.move('c7c8q'));
  assert(promotion.chess.isStalemate());
});

test('Nestla PGN-greiner overlever import og eksport utan persondata', () => {
  const tree = importVariations('[White "Namn"]\n\n1. e4 (1. d4 d5 (1... Nf6)) e5 2. Nf3 Nc6 3. Bb5 *');
  assert.equal(tree.root.children.length, 2);
  assert.equal(tree.root.children[1].children.length, 2);
  assert(!tree.exportPgn().includes('Namn'));
  assert.equal(importVariations(tree.exportPgn()).count, tree.count);
  assert.throws(() => importVariations('1. e4 (1. Na5) e5 *'));
});

test('Vendepunkt rangerer tap med rett forteikn for begge fargar', async () => {
  const tree = importVariations('1. e4 e5 2. Nf3 Nc6 *');
  const counts = [];
  const engine = {
    async search(position, { rootMove }) {
      const value = (position.turn === 'w' ? 1 : -1) * (rootMove ? -100 : 90);
      return { move: rootMove || 'annet', info: { type: 'cp', value } };
    }
  };
  const result = await findTurningPoints(tree.source, engine, { running: () => true, update: n => counts.push(n) });
  assert.deepEqual(counts, [1,2,3,4]);
  assert(result.points.every(point => point.swing === 190));
  assert.equal(result.points.length, 4);
  assert.deepEqual(samplePlies(4), [0,1,2,3]);
  assert.equal(samplePlies(100).length, 24);
});

test('Rask mattmotor samsvarer med det offentlege sjakk-API-et', () => {
  const game = new Game('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');
  assert.deepEqual(forcedMate(game.chess, 1), mateTree(game.chess, 1));
});
