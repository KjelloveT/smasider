// CAPPY_SAMPLE=30 node --test sudoku/tests/cappy-generate.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const classic = require('../verktoy/cappy.cjs');
const family = require('../verktoy/cappy-family.cjs');
require('../js/cappy-bank.js');
require('../js/cappy-family-bank.js');
require('../js/cappy-generate.js');
require('../js/cappy-queue.js');
require('../js/cappy-session.js');

const sample = Number(process.env.CAPPY_SAMPLE || 3);
const keys = new Set([...Object.values(CappyBank).flat(), ...Object.values(CappyFamilyBank).flat().map(b => b.map)]
  .map(CappyGenerate.canonical));
assert.equal(keys.size, 700);

function verifyMap(map, n, areas) {
  assert.equal(new Set(map).size, areas);
  for (const label of new Set(map)) {
    const group = new Set([map.indexOf(label)]);
    for (const i of group) for (const j of [i - n, i + n, i + 1, i - 1]) {
      if (map[j] === label && Math.abs(i % n - j % n) <= 1) group.add(j);
    }
    assert.equal(group.size, [...map].filter(a => a === label).length);
  }
}

for (const id of [...Object.keys(CappyBank), ...Object.keys(CappyFamilyBank)]) {
  for (let level = 0; level < (CappyBank[id] ? 1 : 3); level++) {
    test(id + ' / ' + level + ' – nye brett, teljing, deling og hint', () => {
      const rng = Vy.rng(813872 + level);
      let attempts = 0, count = 0, time = 0, check = 0;
      const latencies = [];
      const solutions = new Set();
      while (count < sample && attempts++ < sample * 600) {
        const start = performance.now();
        const result = CappyGenerate.verify(id, level, 1 + Math.floor(rng() * 2147483647));
        time += performance.now() - start;
        if (!result || keys.has(result.key)) continue;
        latencies.push(time - latencies.reduce((a, b) => a + b, 0));
        keys.add(result.key);
        count++;
        const { map, clues } = result.board;
        const [n, q, k] = family.sizes[id] || [+id, 1, 1];
        verifyMap(map, n, n * q / k);
        const before = performance.now();
        const answers = q === 1 ? classic.solutions(map) : family.search(n, q, null, map, k, clues);
        check += performance.now() - before;
        assert.equal(answers.length, 1);
        solutions.add(answers[0].join());
        if (clues) {
          assert.equal(family.search(n, q, null, map, k).length, 2);
          assert.ok(Object.values(clues).some(s => s.length > 1));
        }
        const logic = q === 1 ? CappyLogic(map) : CappyFamily(id, result.board);
        const marks = Array(map.length).fill(0);
        let combined = 0;
        for (let move; (move = logic.step(marks));) {
          if (move.groups || move.pairs) combined++;
          for (const i of move.targets) {
            assert.equal(marks[i], 0);
            assert.equal(answers[0].includes(i), move.value === 1);
            marks[i] = move.value;
          }
        }
        assert.deepEqual(logic.inspect(marks).remaining, []);
        if (level === 2 || id === '8') assert.ok(combined >= 2);
        else assert.equal(combined, 0);
        const [variant, version, band, token] = result.code.split('-');
        assert.equal(version, 'v1');
        assert.deepEqual(CappyGenerate.verify(variant, +band, parseInt(token, 36)), result);
      }
      assert.equal(count, sample);
      latencies.sort((a, b) => a - b);
      console.log(id, level, count + '/' + attempts, 'solutions', solutions.size, 'ms avg/p95/recount',
        ...[time / count, latencies[Math.ceil(.95 * count) - 1], check / count].map(x => x.toFixed(1)));
    });
  }
}

test('Tomme søkjebudsjett er aldri prov på ei unik løysing', () => {
  assert.throws(() => family.search(14, 3, null, CappyFamilyBank.trio[0].map, 3, {}, 1), RangeError);
});

test('Avbrot, gamle svar, feil på arbeidstråd og ugyldige kodar', t => {
  const jobs = [];
  const old = global.Worker;
  t.after(() => { global.Worker = old; });
  global.Worker = class {
    postMessage(msg) { this.msg = msg; jobs.push(this); }
    terminate() { this.stopped = true; }
  };
  let data, text;
  const queue = CappyQueue({ getGameState: () => data, setGameState: (_, v) => { data = v; } }, v => { text = v; });
  queue.start('trio', 2);
  queue.start('duo', 1);
  assert.ok(jobs[0].stopped);
  jobs[0].onmessage({ data: { code: 'trio-v1-2-1' } });
  assert.equal(queue.take(), undefined);
  queue.toggle();
  assert.ok(jobs[1].stopped);
  queue.toggle();
  assert.equal(jobs[2].msg.id, 'duo');
  jobs[2].onmessage({ data: { code: 'duo-v1-1-2', key: 'test' } });
  assert.equal(queue.take(), 'duo-v1-1-2');
  queue.load('duo-v1-1-2', item => assert.equal(item.key, 'test'));
  assert.deepEqual(data.recent, ['test']);
  queue.stop();
  assert.equal(queue.load('duo-v1-3-ab', assert.fail), false);
  assert.equal(queue.load('8-v1-2-1', assert.fail), false);
  assert.equal(queue.load('5-v1-0-zzzzzzz', assert.fail), false);
  global.Worker = class { constructor() { throw Error(); } };
  queue.start('5', 0);
  assert.equal(text, 'Du kan spele vidare');
});

test('Nylaga brett har avgrensa lagring og eigne angresteg', () => {
  let data;
  const store = { getGameState: () => data, setGameState: (_, v) => { data = v; } };
  CappySession(store, 5, 1).play(0, 1);
  for (let i = 1; i <= 80; i++) CappySession(store, 5, 'v1-0-' + i).cross(new Set([1, 2, 3]));
  assert.equal(Object.keys(data.boards).length, 65);
  assert.equal(CappySession(store, 5, 1).state[0], 1);
  const session = CappySession(store, 5, 'v1-0-80');
  assert.deepEqual(session.state.slice(1, 4), [2, 2, 2]);
  session.undo();
  assert.ok(session.state.every(v => v === 0));
});

test('Frosne v1-lenkjer beheld kart, orientering og piler', () => {
  const fixtures = {
    '5-v1-0-vurx1j': '41733bd2cd9d', '6-v1-0-cydwca': 'a410a5eb5d95',
    '7-v1-0-fbxjc': 'e381d04095c3', '8-v1-0-qzck6e': 'f4a89ae922a5',
    'duo-v1-0-hry7ik': '8489ec5d8a40', 'duo-v1-1-flz53o': 'aeafe1f4a58a', 'duo-v1-2-tsu8qp': 'f476af6a9ca0',
    'trio-v1-0-aduhxk': '73c90a0330fa', 'trio-v1-1-xr13e8': '9e7dbb4c1fdc', 'trio-v1-2-s215y2': 'c0e63fa49b4f',
    'small-v1-0-xjx20b': '6f33e0802397', 'small-v1-1-sd0wh3': '3c0f59205c67', 'small-v1-2-3qntn7': '9557162d2aa5',
    'compass-v1-0-xjx20b': '7b594ba3af46', 'compass-v1-1-sd0wh3': '3aebfb556d9f', 'compass-v1-2-s215y2': 'dac10290da46'
  };
  for (const [code, digest] of Object.entries(fixtures)) {
    const [id, , level, token] = code.split('-');
    const { board } = CappyGenerate.verify(id, +level, parseInt(token, 36));
    assert.equal(require('node:crypto').createHash('sha256').update(JSON.stringify(board)).digest('hex').slice(0, 12), digest);
  }
});

test('Krasj og tidsavbrot gjev same nivå og kan prøvast att med same frø', t => {
  const original = global.Worker;
  t.after(() => { global.Worker = original; });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let job, data;
  global.Worker = class {
    postMessage(msg) { job = this; this.msg = msg; }
    terminate() { this.stopped = true; }
  };
  const store = { getGameState: () => data, setGameState: (_, v) => { data = v; } };
  const queue = CappyQueue(store, () => {});
  const code = 'trio-v1-2-114y4e';
  const session = () => CappySession(store, 14, code.slice(5), 'trio');
  session().cross(new Set([193, 194, 195]));
  const failures = [];
  const fail = (...args) => failures.push(args);
  queue.load(code, fail);
  const first = job;
  first.onerror();
  assert.ok(first.stopped);
  queue.load(code, fail);
  assert.deepEqual(job.msg, first.msg);
  t.mock.timers.tick(5999);
  assert.equal(failures.length, 1);
  t.mock.timers.tick(1);
  assert.ok(job.stopped);
  assert.deepEqual(failures, [[null, 'trio', 2], [null, 'trio', 2]]);
  let result;
  queue.load(code, item => { result = item; });
  assert.deepEqual(job.msg, first.msg);
  job.onmessage({ data: CappyGenerate.verify(job.msg.id, job.msg.level, job.msg.seed) });
  assert.equal(result.code, code);
  assert.deepEqual(session().state.slice(-3), [2, 2, 2]);
  session().undo();
  assert.ok(session().state.every(v => !v));
});
