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

for (const [n, min, max] of [[5, 0, 2], [6, 3, 5], [7, 6, Infinity], [8, 9, Infinity]]) {
  test(n + ' × ' + n + ' har 100 unike logiske brett og trygge hint', () => {
    for (let seed = 1; seed <= 1000; seed++) assert.ok(connected(grow(n, seed)));
    assert.equal(new Set(CappyBank[n]).size, 100);
    for (const map of CappyBank[n]) {
      assert.equal(map.length, n * n);
      assert.ok(connected(map));
      const answers = solutions(map);
      assert.equal(answers.length, 1);
      const stats = {};
      const score = grade(map, stats);
      if (n === 8) assert.ok(stats.pairs >= 2);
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

require('../js/cappy-session.js');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../../js/vyrdepil-storage.js'), 'utf8');
function load(localStorage) {
  return vm.runInNewContext(source + '\nVyrdepilStorage;', { localStorage });
}

test('Framgang, angre og omstart overlever omlasting og brettbyte', () => {
  let raw = '{"sudoku":{"state":{"version":1}}}';
  const disk = { getItem: () => raw, setItem: (_, s) => { raw = s; } };
  const open = (number = 1, n = 5) => CappySession(load(disk), n, number);
  const board = open();
  board.play(0, 1);
  board.play(1, 2);
  open(2).play(8, 2);
  open(1, 6).play(4, 1);
  assert.deepEqual(open().state.slice(0, 2), [1, 2]);
  assert.equal(open().undo(), 1);
  assert.deepEqual(open().state.slice(0, 2), [1, 0]);
  const answer = solutions(CappyBank[5][0])[0];
  for (const i of answer.slice(1)) open().play(i, 1);
  const complete = open().state;
  assert.deepEqual(CappyLogic(CappyBank[5][0]).inspect(complete).remaining, []);
  open().restart();
  assert.ok(open().state.every(v => !v));
  assert.equal(open(2).state[8], 2);
  assert.equal(open(1, 6).state[4], 1);
  open().undo();
  assert.deepEqual(open().state, complete);
  assert.equal(JSON.parse(raw).sudoku.state.version, 1);
  for (let i = 0; i < 55; i++) open().play(1, 2);
  assert.equal(JSON.parse(raw).cappydoku.state.boards['5-1'].history.length, 50);
});

test('Blokkert, fullt eller øydelagt lager gir spel i minnet utan overskriving', () => {
  const deny = () => { throw new Error('Denied'); };
  for (const disk of [
    { getItem: deny },
    { getItem: () => null, setItem: deny },
    { getItem: () => '{', setItem: () => assert.fail('Overskriving') }
  ]) {
    const store = load(disk);
    const open = () => CappySession(store, 5, 1);
    open().play(3, 2);
    assert.equal(store.getStatus().mode, 'memory');
    assert.equal(open().state[3], 2);
    open().undo();
    assert.ok(open().state.every(v => !v));
  }
});

test('Ugyldige merke og angresteg blir forkasta', () => {
  const data = { version: 1, boards: { '5-1': { marks: '9'.repeat(25), history: ['invalid'] } } };
  const open = () => CappySession({ getGameState: () => data }, 5, 1);
  assert.ok(open().state.every(v => !v));
  data.boards['5-1'].marks = '2'.repeat(25);
  assert.equal(open().canUndo, false);
  assert.ok(open().state.every(v => v === 2));
});

test('Forklaringane viser reelle sperrer og hint fører fram på alle bretta', () => {
  for (const map of Object.values(CappyBank).flat()) {
    const logic = CappyLogic(map);
    const state = Array(map.length).fill(0);
    const [answer] = solutions(map);
    for (let h; (h = logic.nextHint(state));) {
      for (const { options, blocked, pairs } of h.reasons) {
        for (const i of blocked) assert.ok(pairs ? pairs.every(pair => pair.some(j => logic.clash(i, j))) : options.every(j => logic.clash(i, j)));
      }
      for (const i of h.targets) {
        assert.equal(state[i], 0);
        assert.equal(answer.includes(i), h.value === 1);
        state[i] = h.value;
      }
    }
    assert.deepEqual(logic.inspect(state).remaining, []);
  }
});

require('../js/cappy-drag.js');
for (const type of ['touch', 'mouse', 'pen', 'right']) {
  test('Eitt kryssdrag med angre etter omlasting – ' + type, () => {
    const board = { children: Array.from({ length: 25 }, () => ({})), setPointerCapture() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 250, height: 250 }) };
    let raw;
    const disk = { getItem: () => raw ?? null, setItem: (_, s) => { raw = s; } };
    const open = () => CappySession(load(disk), 5, 1);
    open().play(1, 1);
    open().play(2, 2);
    const before = open().state;
    CappyDrag(board, () => type !== 'right', () => {}, (visited, first) => {
      if (visited.size > 1) open().cross(visited);
      else open().play(first, 2);
    }, () => {});
    const down = { isPrimary: true, pointerType: type === 'right' ? 'mouse' : type,
      button: type === 'right' ? 2 : 0, pointerId: 1, target: board.children[0],
      preventDefault() {}, clientX: 25, clientY: 25 };
    board.onpointerdown(down);
    board.onpointermove({ ...down, clientX: 225 });
    board.onpointerup(down);
    assert.deepEqual(open().state.slice(0, 5), [2, 1, 2, 2, 2]);
    open().undo();
    assert.deepEqual(open().state, before);
    board.onpointerdown(down);
    board.onpointercancel(down);
    board.onpointerup(down);
    assert.deepEqual(open().state, before);
    board.onpointerdown(down);
    board.onpointerup(down);
    assert.equal(open().state[0], 2);
  });
}

for (const width of [320, 390]) {
  test('Flytt brettet og kryssdrag på Trio ved ' + width + ' px', () => {
    let raw;
    const disk = { getItem: () => raw ?? null, setItem: (_, s) => { raw = s; } };
    const open = () => CappySession(load(disk), 14, 12, 'trio');
    const viewport = {
      scrollLeft: 0, scrollTop: 0,
      scrollTo(x, y) {
        this.scrollLeft = Math.max(0, Math.min(756 - width, x));
        this.scrollTop = Math.max(0, Math.min(756 - 400, y));
      }
    };
    const board = {
      children: Array.from({ length: 196 }, () => ({})), setPointerCapture() {},
      getBoundingClientRect: () => ({ left: -viewport.scrollLeft, top: -viewport.scrollTop, width: 756, height: 756 })
    };
    let pan = true;
    CappyDrag(board, () => !pan, () => assert.ok(!pan), set => open().cross(set),
      () => {}, () => pan ? viewport : null);
    const event = (clientX, clientY) => ({ pointerId: 1, pointerType: 'touch', button: 0,
      target: board.children[193], isPrimary: true, clientX, clientY, preventDefault() {} });
    for (let i = 0; i < 2; i++) {
      board.onpointerdown(event(width - 10, 395));
      board.onpointermove(event(30, 20));
      board.onpointerup(event(10, 10));
    }
    assert.equal(raw, undefined);
    assert.deepEqual([viewport.scrollLeft, viewport.scrollTop], [756 - width, 356]);
    pan = false;
    board.onpointerdown(event(width - 135, 373));
    board.onpointerup(event(width - 27, 373));
    assert.deepEqual(open().state.slice(-3), [2, 2, 2]);
    open().undo();
    assert.ok(open().state.every(v => !v));
    assert.equal(open().canUndo, false);
  });
}

for (const pointerType of ['mouse', 'pen', 'touch']) {
  test('Kapy ved slepp, straks kryss ved sveip – ' + pointerType, () => {
    const board = { children: Array.from({ length: 25 }, () => ({})), setPointerCapture() {},
      classList: { add() {}, remove() {} },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 250, height: 250 }) };
    const down = { pointerType, pointerId: 1, button: 0, isPrimary: true, target: board.children[0],
      clientX: 25, clientY: 25, preventDefault() {} };
    const taps = [], strokes = [], previews = [];
    CappyDrag(board, () => false, (i, touch) => {
      assert.equal(touch, pointerType === 'touch');
      previews.push(i);
    }, (visited, first, paintOnly) => {
      assert.ok(paintOnly);
      strokes.push([...visited]);
    }, () => {}, undefined, () => i => taps.push(i));
    board.onpointerdown(down);
    assert.deepEqual(taps, []);
    board.onpointerup({ ...down, clientX: 30 });
    board.onpointerdown(down);
    board.onpointermove({ ...down, clientX: 225 });
    assert.deepEqual(previews, [0, 1, 2, 3, 4]);
    board.onpointerup(down);
    board.onpointerdown(down);
    board.onpointerup({ ...down, clientY: 225 });
    board.onpointerdown(down);
    board.onpointermove({ ...down, clientX: 225 });
    board.onpointercancel(down);
    board.onpointerup(down);
    assert.deepEqual(taps, [0]);
    assert.deepEqual(strokes, [[0, 1, 2, 3, 4], [0, 5, 10, 15, 20]]);
  });
}
