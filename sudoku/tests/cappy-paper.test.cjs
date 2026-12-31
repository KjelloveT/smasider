'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
require('../verktoy/cappy.cjs');
require('../verktoy/cappy-family.cjs');
require('../js/cappy-bank.js');
require('../js/cappy-family-bank.js');
require('../js/cappy-generate.js');
require('../js/puzzles.js');
require('../js/cappy-paper.js');
global.self = {};
global.importScripts = () => {};
require('../js/cappy-worker.js');

function open(code) {
  const source = Sudoku.cappy.parse(code);
  const messages = [];
  global.postMessage = result => messages.push(result);
  self.onmessage({ data: { ...source, ...Sudoku.cappy.config(source.variant, source.level),
    worksheet: true, amount: 1 } });
  assert.equal(messages.length, 2, code);
  const { board, solution } = messages[0];
  assert.equal(messages[0].code, code);
  const mode = Sudoku.cappy.variants[source.variant].id;
  const logic = mode === 'classic' ? CappyLogic(board.map) : CappyFamily(mode, board);
  const state = Array.from(board.map, (_, i) => solution.includes(i) ? 1 : 0);
  const result = logic.inspect(state);
  assert.ok(!result.conflict, code);
  assert.deepEqual(result.remaining, [], code);
  return board;
}

test('Alle 700 faste fasitar passar bretta i spelet', () => {
  for (const [id, bank] of Object.entries({ ...CappyBank, ...CappyFamilyBank })) {
    bank.forEach((item, i) => assert.deepEqual(open(id + '-' + (i + 1)), typeof item === 'string' ? { map: item } : item));
  }
});

test('Nylaga ark kan opnast med same brettkode i alle modus og nivå', () => {
  for (const info of Object.values(Sudoku.cappy.variants)) {
    info.levels.forEach((_, level) => {
      const data = Sudoku.cappy.config(info.family, String(level));
      let result;
      for (let seed = 1; !result && seed <= 5000; seed++) result = CappyGenerate.verify(data.id, data.level, seed);
      assert.ok(result);
      assert.equal(result.solution, undefined);
      assert.deepEqual(open(result.code), result.board);
      assert.equal(Sudoku.cappy.parse(result.code).level, level);
    });
  }
  for (const code of ['duo-0', 'trio-76', '5-101', '5-v1-2-3', 'small-v1-1-zzzzzzz', 'trio-1#']) {
    assert.equal(Sudoku.cappy.parse(code), null);
  }
});
