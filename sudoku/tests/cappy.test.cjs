const test = require('node:test');
const assert = require('node:assert/strict');
const { solutions, grade, grow } = require('../verktoy/cappy.cjs');
require('../js/cappy-bank.js');

function connected(map) {
  const n = Math.sqrt(map.length);
  if (new Set(map).size !== n) return false;
  for (const area of new Set(map)) {
    const seen = new Set([map.indexOf(area)]);
    for (const i of seen) {
      for (const j of [i - n, i + n, i - 1, i + 1]) {
        if (Math.abs(i % n - j % n) <= 1 && map[j] === area) seen.add(j);
      }
    }
    if (seen.size !== Array.from(map).filter(x => x === area).length) return false;
  }
  return true;
}

test('Søket skil mellom null, éi og fleire løysingar uavhengig av samanheng', () => {
  const digits = s => s.replaceAll('/', '').replace(/[A-E]/g, a => a.charCodeAt(0) - 65);
  assert.equal(solutions(digits('AAAA/BBBB/CCCC/DDDD')).length, 2);
  assert.deepEqual(solutions(digits('AAAA/ABBB/CCCC/DDDD')), [[1, 7, 8, 14]]);
  assert.equal(solutions(digits('AAAA/ABBB/DCCC/DDDD')).length, 0);
  for (const first of ['B', 'C']) {
    const map = digits(first + 'BAAC/DBBCC/DDDCC/DDDCC/DEEEE');
    assert.deepEqual(solutions(map), [[3, 6, 14, 15, 22]]);
    assert.equal(connected(map), first === 'B');
    assert.equal(CappyLogic(map).clash(14, 22), '');
  }
});

for (const [n, min, max] of [[5, 0, 2], [6, 3, 5], [7, 6, Infinity]]) {
  test(n + ' × ' + n + ' har 100 unike logiske brett og trygge hint', () => {
    for (let seed = 1; seed <= 1000; seed++) assert.ok(connected(grow(n, seed)));
    assert.equal(new Set(CappyBank[n]).size, 100);
    for (const map of CappyBank[n]) {
      assert.equal(map.length, n * n);
      assert.ok(connected(map));
      const answers = solutions(map);
      assert.equal(answers.length, 1);
      const score = grade(map);
      assert.ok(score >= min && score <= max);
      const state = Array(n * n).fill(0);
      const logic = CappyLogic(map);
      for (let step; (step = logic.step(state));) {
        for (const i of step.targets) {
          assert.equal(state[i], 0);
          assert.equal(answers[0].includes(i), step.value === 1);
          state[i] = step.value;
        }
      }
      assert.equal(state.filter(v => v === 1).length, n);
      assert.deepEqual(logic.inspect(state).remaining, []);
    }
  });
}
