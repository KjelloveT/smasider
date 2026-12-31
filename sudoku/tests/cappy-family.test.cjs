const test = require('node:test');
const assert = require('node:assert/strict');
const { search, puzzle, measure, sizes, seeds, bearings } = require('../verktoy/cappy-family.cjs');
require('../js/cappy-family-bank.js');
require('../js/cappy-session.js');

function checkAreas(map, n, count) {
  assert.equal(map.length, n * n);
  assert.equal(new Set(map).size, count);
  for (const letter of new Set(map)) {
    const area = new Set([map.indexOf(letter)]);
    for (const i of area) {
      for (const j of [i + n, i - n, i - 1, i + 1]) {
        if (map[j] === letter && Math.abs(i % n - j % n) <= 1) area.add(j);
      }
    }
    assert.equal(area.size, Array.from(map).filter(a => a === letter).length);
  }
}

for (const [mode, bank] of Object.entries(CappyFamilyBank)) {
  const [n, quota, areaQuota] = sizes[mode];
  test(mode + ' – 75 unike, samanhengande og reproduserbare brett med tre nivå', () => {
    assert.equal(bank.length, 75);
    assert.equal(new Set(bank.map(b => b.map)).size, 75);
    const scores = [];
    for (const [id, board] of bank.entries()) {
      assert.deepEqual(puzzle(mode, seeds[mode][id]), board);
      checkAreas(board.map, n, n * quota / areaQuota);
      const answers = search(n, quota, null, board.map, areaQuota, board.clues);
      assert.equal(answers.length, 1);
      const [answer] = answers;
      const logic = CappyFamily(mode, board);
      const marks = Array(n * n).fill(0);
      for (let step; (step = logic.step(marks));) {
        for (const i of step.targets) {
          assert.equal(marks[i], 0);
          assert.equal(answer.includes(i), step.value === 1);
          marks[i] = step.value;
        }
      }
      assert.equal(marks.filter(x => x === 1).length, n * quota);
      assert.deepEqual(logic.inspect(marks).remaining, []);
      assert.equal(logic.nextHint(marks), null);
      if (id < 50) scores.push(measure(mode, board).score);
      else {
        assert.equal(measure(mode, board), null);
        assert.ok(measure(mode, board, true).combined >= 2);
      }
      if (mode === 'compass') {
        assert.equal(search(n, quota, null, board.map, areaQuota).length, 2);
        assert.ok(Object.values(board.clues).some(code => code.length > 1));
        for (const [i, code] of Object.entries(board.clues)) {
          assert.equal(marks[i], 0);
          assert.equal(bearings(n, answer, +i), code);
        }
        const i = Object.keys(board.clues)[0];
        const changed = { ...board.clues, [i]: board.clues[i] === '0' ? '1' : '0' };
        assert.ok(CappyFamily(mode, { ...board, clues: changed }).inspect(marks).conflict);
      }
    }
    assert.ok(Math.max(...scores.slice(0, 25)) < Math.min(...scores.slice(25)));
  });

  test(mode + ' – spel gjennom med hint utan å gjette', () => {
    for (const board of [bank[0], bank[49], bank[50], bank[74]]) {
      const logic = CappyFamily(mode, board);
      const marks = Array(n * n).fill(0);
      for (let h; (h = logic.nextHint(marks));) {
        for (const i of h.targets) {
          assert.equal(marks[i], 0);
          marks[i] = h.value;
        }
      }
      assert.deepEqual(logic.inspect(marks).remaining, []);
    }
  });
}

test('Kompass tek berre med dei næraste i rette retningar, også ved lik avstand', () => {
  assert.equal(bearings(6, [2, 16, 32, 7], 14), '01');
  assert.equal(bearings(6, [2, 16, 26, 12], 14), '0123');
  assert.equal(bearings(6, [2, 17, 32], 14), '0');
});

test('Separate lagringsnøklar, og pilruter toler kryssdrag og trykk', () => {
  let value;
  const store = { getGameState: () => value, setGameState: (_, v) => { value = v; } };
  const open = mode => CappySession(store, 10, 1, mode, mode === 'compass' ? { 2: '01' } : {});
  open('compass').cross(new Set([1, 2, 3]));
  open('compass').play(2, 1);
  open('duo').play(2, 1);
  assert.deepEqual(open('compass').state.slice(1, 4), [2, 0, 2]);
  assert.equal(open('duo').state[2], 1);
  assert.equal(open('small').state[2], 0);
  open('compass').undo();
  assert.ok(open('compass').state.every(v => !v));
});

test('Lokale resultat skil mellom variantar og nivå og tel berre lovlege løysingar', () => {
  const boards = {};
  const store = { getGameState: () => ({ version: 1, boards }) };
  const bank = CappyFamilyBank.duo;
  const [answer] = search(10, 2, null, bank[0].map, 2);
  boards['duo-1'] = { marks: Array.from(bank[0].map, (_, i) => +answer.includes(i)).join('') };
  boards['duo-2'] = { marks: '1'.repeat(20) + '0'.repeat(80) };
  boards['small-4'] = boards['duo-1'];
  const session = CappySession(store, 10, 3, 'duo');
  assert.equal(session.countOtherWins(bank, 1, 25, 20), 1);
  assert.equal(session.countOtherWins(bank, 26, 25, 20), 0);
});

test('Alle 700 områdekart er ulike også etter spegling, rotasjon og ommerking', () => {
  require('../js/cappy-bank.js');
  const maps = [...Object.values(CappyBank).flat(), ...Object.values(CappyFamilyBank).flat().map(b => b.map)];
  const canonical = new Set();
  for (let map of maps) {
    const n = Math.sqrt(map.length);
    const variants = [];
    for (let r = 0; r < 4; r++) {
      map = Array.from(map, (_, i) => map[(n - 1 - i % n) * n + Math.floor(i / n)]).join('');
      const mirror = Array.from(map, (_, i) => map[i - i % n + n - 1 - i % n]).join('');
      for (const grid of [map, mirror]) {
        const labels = [...new Set(grid)];
        variants.push(Array.from(grid, ch => String.fromCharCode(65 + labels.indexOf(ch))).join(''));
      }
    }
    canonical.add(variants.sort()[0]);
  }
  assert.equal(canonical.size, 700);
});
