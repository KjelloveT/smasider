'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
require('../../js/vyrdepil-util.js');
for (const file of ['puzzles', 'constraints', 'search', 'logic', 'patterns', 'generate']) {
  require('../js/' + file + '.js');
}

const { constraints, search, logic, generate, puzzles } = Sudoku;

test('Største tal minus summen av resten er uavhengig av rekkjefølgje', () => {
  const { cageTotal } = constraints;
  for (const numbers of [[9, 3, 2], [2, 9, 3], [3, 2, 9]]) assert.equal(cageTotal(numbers, '-'), 4);
  assert.equal(cageTotal([4, 9], '-'), 5);
  assert.equal(cageTotal([9, 2, 1, 1, 1], '-'), 4);
  assert.equal(cageTotal([3, 2, 1], '-'), 0);
  assert.equal(cageTotal([2, 3, 4], '-'), -1);
  assert.equal(cageTotal([3, 9], '/'), 3);
  assert.ok(Number.isNaN(cageTotal([9, 3, 1], '/')));
});

test('Den skjulte reknearten brukar rett regelsett for eldre og nye oppgåver', () => {
  const cells = [0, 1, 5];
  const clues = [{ type: 'cage', cells, total: 2 }];
  const puzzle = { variant: 'math4', hideOperation: true, clues };
  const old = constraints.makeModel(puzzle);
  const updated = constraints.makeModel({ ...puzzle, longSubtraction: true });
  const values = Array(16).fill(0);
  [1, 4, 1].forEach((value, i) => { values[cells[i]] = value; });
  assert.equal(search.solve(old, values, { limit: 1 }).count, 0);
  assert.equal(search.solve(updated, values, { limit: 1 }).count, 1);
  [1, 2, 1].forEach((value, i) => { values[cells[i]] = value; });
  assert.equal(search.solve(old, values, { limit: 1 }).count, 1);
  assert.equal(search.solve(updated, values, { limit: 1 }).count, 1);
});

test('Avgrensing av store bur mistar ingen kandidatar for minus eller skjult rekneart', () => {
  const cells = [0, 1, 2, 10, 19];
  for (const [operation, total] of [['-', 3], [undefined, 3], [undefined, 12]]) {
    const clue = { type: 'cage', cells, total, ...(operation && { operation }) };
    const puzzle = { variant: 'math9', longSubtraction: true, hideOperation: !operation, clues: [clue] };
    const model = constraints.makeModel(puzzle);
    const allowed = [];
    function enumerate(used) {
      if (used.length === cells.length) {
        const sum = used.reduce((a, b) => a + b);
        const product = used.reduce((a, b) => a * b);
        if (2 * Math.max(...used) - sum === clue.total
          || (!operation && (sum === clue.total || product === clue.total))) allowed.push(...used.map(constraints.bit));
        return;
      }
      const cell = cells[used.length];
      for (let value = 1; value <= 9; value++) {
        if (used.some((v, i) => value === v && model.peers[cell].includes(cells[i]))) continue;
        enumerate([...used, value]);
      }
    }
    enumerate([]);
    assert.ok(allowed.length);
    assert.deepEqual([...model.constraints[0].tuples], allowed);
  }
});

for (const variant of ['math4', 'math6', 'math9']) {
  test(variant + ' har positive minusbur med minst tre ruter på kvart nivå og i begge modusar', () => {
    for (const level of puzzles.levelsFor(variant)) {
      for (const hideOperation of [false, true]) {
        const puzzle = generate(variant, level, 27, { hideOperation });
        assert.ok(puzzle);
        assert.equal(puzzle.longSubtraction, true);
        assert.ok(puzzle.clues.some(clue => {
          const values = clue.cells.map(cell => puzzle.solution[cell]);
          return values.length >= 3 && clue.total > 0
            && (hideOperation ? !Object.hasOwn(clue, 'operation') : clue.operation === '-')
            && 2 * Math.max(...values) - values.reduce((a, b) => a + b) === clue.total;
        }));
        const model = constraints.makeModel(puzzle);
        const found = search.solve(model, puzzle.givens);
        assert.equal(found.aborted, false);
        assert.equal(found.count, 1);
        assert.deepEqual(found.solution, puzzle.solution);
        const result = logic.analyze(model, puzzle.givens);
        assert.equal(result.status, 'solved');
        assert.equal(logic.difficulty(result.stats, model.variant), level);
        if (level === 'extreme') assert.equal(logic.analyze(model, puzzle.givens, false, { crossCages: false }).status, 'stuck');
      }
    }
  });
}
