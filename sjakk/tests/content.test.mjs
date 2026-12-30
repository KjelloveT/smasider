import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Game, uci, positionKey } from '../js/game.mjs';
import { lessons, lessonFen, lessonMoveCorrect } from '../js/lessons.mjs';
import { mateTree, openingIndex, openingMatch } from '../js/study.mjs';
import { Exercise } from '../js/exercises.mjs';

const json = file => JSON.parse(readFileSync(new URL(file, import.meta.url)));

test('40 unike oppdrag; alle trekk, fire hint og omstart', () => {
  assert.equal(lessons.length, 40);
  assert.equal(new Set(lessons.map(lesson => lesson.id)).size, 40);
  for (const lesson of lessons) {
    const exercise = new Exercise(lesson);
    exercise.flipped = true;
    assert.equal(exercise.hint, 0);
    for (let i = 0; i < 4; i++) assert.ok(exercise.help(), lesson.id);
    assert(!exercise.done && !exercise.found.size);
    if (lesson.squares) {
      for (const square of lesson.squares) {
        assert.match(square, /^[a-h][1-8]$/);
        exercise.choose(square);
      }
    } else {
      const start = new Game(lessonFen(lesson));
      const moves = start.legal.map(uci).filter(move => lessonMoveCorrect(lesson, start, move));
      assert.ok(moves.length, lesson.id);
      exercise.move(moves[0]);
      if(exercise.follow) exercise.move(exercise.follow);
      if (lesson.goal[0].length >= 4 && !['mate','playable'].includes(lesson.goal[0])) assert.deepEqual([...moves].sort(), [...lesson.goal].sort(), lesson.id);
    }
    assert.ok(exercise.done, lesson.id);
    assert.equal(new Exercise(lesson).hint, 0, lesson.id);
  }
});

test('300 nøtter med alle angripar- og forsvarsgreiner, frå rett side', () => {
  const { puzzles, version } = json('../data/notter.json');
  assert.equal(version, 1);
  assert.equal(puzzles.length, 300);
  assert.equal(new Set(puzzles.map(puzzle => puzzle.id)).size, 300);
  const source = new Map(readFileSync(new URL('../source/puzzles.csv', import.meta.url), 'utf8')
    .trim().split('\n').slice(1).map(row => row.split(',')).map(row => [row[0], row]));
  const counts = {};
  for (const item of puzzles) {
    const [, fen, moves] = source.get(item.id);
    const original = new Game(fen);
    const [initial, ...line] = moves.split(' ');
    assert.ok(original.move(initial), item.id);
    assert.equal(original.chess.fen(), item.fen, item.id);
    const game = new Game(item.fen);
    assert.deepEqual(mateTree(game.chess, item.mate * 2 - 1), item.tree, item.id);
    if (item.mate === 2) assert.equal(mateTree(game.chess, 1), null, item.id);
    const walk = (node, game, depth) => {
      if (!Object.keys(node).length) {
        assert.ok(game.chess.isCheckmate(), item.id);
        assert.equal(depth, item.mate * 2 - 1, item.id);
        return;
      }
      if (depth % 2) assert.deepEqual(Object.keys(node).sort(), game.legal.map(uci).sort(), item.id);
      for (const [move, child] of Object.entries(node)) {
        assert.ok(game.move(move), item.id);
        walk(child, game, depth + 1);
        game.undo();
      }
    };
    walk(item.tree, game, 0);
    let branch = item.tree;
    for (const move of line) {
      branch = branch[move];
      assert.ok(branch, item.id);
    }
    const key = item.mate + game.turn;
    counts[key] = (counts[key] || 0) + 1;
  }
  assert.deepEqual(counts, { '1w': 75, '1b': 75, '2w': 75, '2b': 75 });
});

test('alle 3865 opningar kan spelast att og slåast opp med stillingsnøklar', () => {
  const rows = json('../data/opningar.json');
  assert.equal(rows.length, 3865);
  const index = openingIndex(rows);
  for (const [eco, name, moves, key] of rows) {
    assert.match(eco, /^[A-E]\d{2}$/);
    const game = new Game();
    for (const move of moves) assert.ok(game.move(move, { study: true }), name + ': ' + move);
    assert.equal(positionKey(game.chess), key, name);
    assert.ok(openingMatch(index, game), name);
  }
});

test('repetisjon tek vare på tidlegare framgang og avgrensar dagssett', async () => {
  const { orderPuzzles, readProgress, recordResult } = await import('../js/progress.mjs');
  const completed = {};
  recordResult(completed, 'test-a', false, 1);
  assert.deepEqual(completed['test-a'], { level: 2, streak: 1, due: 2 });
  recordResult(completed, 'test-a', false, 2);
  assert.equal(completed['test-a'].due, 5);
  recordResult(completed, 'test-a', true, 5);
  assert.deepEqual(completed['test-a'], { level: 1, streak: 0, due: 6 });
  assert.equal(readProgress({ 'test-b': 2 })['test-b'].level, 2);
  const items = [{ id: 'test-a' }, { id: 'test-b' }];
  assert.deepEqual(orderPuzzles(items, completed, 6), { due: [items[0]], new: [items[1]] });
});

test('vel alle unike nøtter med rett side og mategrep', async () => {
  const { makeRound } = await import('../js/exercises.mjs');
  const { puzzles } = json('../data/notter.json');
  for (const side of ['w','b']) {
    for (const mate of [1,2]) {
      const round = makeRound(puzzles, mate, side);
      assert.ok(round.length > 12);
      assert.equal(new Set(round.map(puzzle => puzzle.id)).size, round.length);
      assert.ok(round.every(puzzle => puzzle.mate === mate && puzzle.fen.split(' ')[1] === side));
    }
  }
});

test('2 700 valfrie nøtter, unike stillingar og spelbare komplette forsvar', () => {
  const base = json('../data/notter.json').puzzles;
  const { puzzles, version } = json('../data/notter-ekstra.json');
  assert.equal(version, 1);
  assert.equal(puzzles.length, 2700);
  assert.equal(new Set([...base, ...puzzles].map(item => item.id)).size, 3000);
  const rows = new Map(readFileSync(new URL('../source/puzzles-extra.csv', import.meta.url), 'utf8')
    .trimEnd().split('\n').slice(1).map(row => row.split(',')).map(row => [row[0], row]));
  const keys = new Set(base.map(item => positionKey(new Game(item.fen).chess)));
  const counts = {};
  for (const item of puzzles) {
    const [, fen, line] = rows.get(item.id);
    const [setup, ...solution] = line.split(' ');
    const game = new Game(fen);
    assert.ok(game.move(setup, { study: true }), item.id);
    assert.equal(game.chess.fen(), item.fen, item.id);
    const key = positionKey(game.chess);
    assert.ok(!keys.has(key), item.id);
    keys.add(key);
    const kind = item.mate + game.turn;
    counts[kind] = (counts[kind] || 0) + 1;
    const walk = (node, ply) => {
      const moves = Object.keys(node);
      if (!moves.length) {
        assert.equal(ply, item.mate * 2 - 1, item.id);
        assert.ok(game.chess.isCheckmate(), item.id);
        return;
      }
      if (ply % 2) assert.deepEqual(moves.sort(), game.legal.map(uci).sort(), item.id);
      for (const [move, next] of Object.entries(node)) {
        assert.ok(game.move(move, { study: true }), item.id);
        walk(next, ply + 1);
        game.undo();
      }
    };
    walk(item.tree, 0);
    let branch = item.tree;
    for (const move of solution) {
      branch = branch[move];
      assert.ok(branch, item.id);
    }
    assert.equal(Object.keys(branch).length, 0, item.id);
  }
  assert.deepEqual(counts, { '1b': 675, '1w': 675, '2b': 675, '2w': 675 });
});
