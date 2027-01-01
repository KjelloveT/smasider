'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const values = new Map();
const storage = {
  get length() { return values.size; },
  key: index => Array.from(values.keys())[index],
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key)
};
const context = vm.createContext({
  performance, localStorage: storage,
  fetch: async () => ({ ok: true, json: async () => json('ordsmia/norsk_ordliste.json') })
});
vm.runInContext('window = globalThis', context);
const load = file => vm.runInContext(read(file), context, { filename: file });
for (const file of [
  'js/vyrdepil-util.js', 'js/vyrdepil-storage.js', 'dagens-utfordring/js/calendar.js', 'js/dagens-samling.js',
  'js/dagens-oppgaver.js', 'duldord/data/ord.js', 'duldord/js/state.js', 'uvissaord/data/ordbank.js',
  'uvissaord/data/dagssett.js', 'uvissaord/js/schedule.js',
  ...['puzzles','constraints','search','logic','daily-bank','classic-weekdays','daily','math-daily-bank','math-daily']
    .map(name => 'sudoku/js/' + name + '.js')
]) load(file);
const numberGame = vm.runInNewContext(read('talsmia/js/game.js') + '\nGame');
const wordGame = vm.runInContext(read('ordsmia/js/game.js').replace('const Game =', 'const WordGame =') + '\nWordGame', context);
const { DagensCalendar: calendar, DagensSamling: daily, Sudoku, DuldordState: duldord, OrdvettSchedule: uvissa } = context;
const dateAt = index => new Date(Date.parse(daily.start) + index * 86400000).toISOString().slice(0, 10);

test('Oslo-dato, skotdag, sommartid, årsdagsnummer og låst Duldord-indeks', () => {
  const year = calendar.dateAt('2026-12-31T23:05:00Z');
  assert.equal(year, '2027-01-01');
  assert.equal(daily.info(year).id, '2027-001');
  assert.equal(daily.info('2026-12-28').day, 362);
  assert.equal(daily.info('2028-02-29').day, 60);
  assert.equal(daily.info('2028-12-31').day, 366);
  assert.equal(daily.valid('2027-02-29'), false);
  assert.equal(calendar.dateAt('2027-06-30T21:59:59Z'), '2027-06-30');
  assert.equal(calendar.dateAt('2027-06-30T22:00:00Z'), '2027-07-01');
  vm.runInContext("Date.now = () => Date.parse('2026-12-31T23:05:00Z')", context);
  assert.equal(duldord.todayIndex(), 150);
  assert.equal(duldord.dateKeyForIndex(0), '2026-08-04');
  assert.equal(duldord.dateKeyForIndex(364), '2027-08-03');
  assert.equal(duldord.dateKeyForIndex(365), '2027-08-04');
});

test('Eitt års fasitar for dei opphavlege åtte utfordringane', async () => {
  assert.equal(await wordGame.loadWordList(), true);
  const geo = json('vidfaren/data/countries.json').countries;
  const byIso = new Map(geo.map(country => [country.iso2, country]));
  const duldordDictionary = new Set(json('duldord/data/gjettbare.json').ord);
  for (let index = 0; index < 366; index++) {
    const date = dateAt(index);
    for (const [name, puzzle] of [['sudoku', Sudoku.daily.puzzleFor(date)], ['mathdoku', Sudoku.mathDaily.puzzleFor(date)]]) {
      const model = Sudoku.constraints.makeModel(puzzle);
      const solved = Sudoku.search.solve(model, puzzle.givens);
      assert.equal(solved.aborted, false, name + ' ' + date);
      assert.equal(solved.count, 1, name + ' ' + date);
      assert.equal(Sudoku.search.conflicts(model, solved.solution).size, 0, name + ' ' + date);
      const level = daily.info(date).level;
      assert.equal(model.size, name === 'sudoku' ? 9 : level < 2 ? 4 : 6);
      if (name === 'mathdoku') {
        assert.ok(model.constraints.some(rule => rule.clue.operation === '-' && rule.cells.length > 2));
      }
    }
    const duldordIndex = calendar.ordinal(date) - calendar.ordinal(context.DULDORD_START);
    assert.ok(duldordDictionary.has(duldord.wordForIndex(duldordIndex)), 'Duldord ' + date);
    const round = uvissa.daily(uvissa.collectionLevel(date), date);
    assert.equal(new Set(round.words.map(word => word.id)).size, 5);
    const { numbers, letters, country } = context.DagensOppgaver;
    const num = numbers(date);
    assert.equal(num.tiles.length, 6);
    assert.equal(new Set(num.witnesses).size, 2);
    for (const expression of num.witnesses) assert.equal(numberGame.parseAndEvaluate(expression, num.tiles).value, num.target, date);
    const words = letters(date);
    assert.equal(words.tiles.length, 9, date);
    const word = wordGame.validateWord(words.witness, words.tiles);
    const longest = wordGame.findLongestPossibleWords(1, words.tiles)[0];
    assert.ok(wordGame.validateWord(longest, words.tiles).valid && longest.length >= words.witness.length, date);
    assert.ok(word.valid && word.length >= words.minimum, 'Ordsmia ' + date + ' ' + words.witness);
    const task = country(date, code => byIso.get(code), geo);
    assert.equal(new Set(task.options.map(option => option.iso2)).size, 4);
    assert.equal(task.options.filter(option => option === task.answer).length, 1);
    if (task.flag) assert.ok(fs.existsSync(path.join(root, 'dagens-utfordring/data/flagg', task.flag)));
    if (task.kind === 'hovudstad') assert.ok(task.answer.capital);
    if (task.kind === 'omriss' || task.kind === 'pin') assert.ok(task.answer.path && task.answer.bbox);
    if (task.kind === 'pin') assert.ok(task.answer.latlng);
  }
});

test('Lokale merke oppgraderer éin gong per spel og gammal dato gir ingen nye merke', () => {
  const now = calendar.dateAt();
  daily.store('duldord', '2026-12-31', 'solved');
  daily.store('duldord', now, 'started');
  assert.equal(daily.records()[now].duldord.status, 1);
  assert.equal(daily.records()['2026-12-31'], undefined);
  daily.games.forEach(([id], index) => {
    daily.store(id, now, 'complete');
    daily.store(id, now, 'started');
    const results = Object.values(daily.records()[now]).filter(result => result.status > 1);
    assert.equal(results.length, index + 1);
    assert.ok(results.every(result => result.status === 2));
    assert.equal(daily.tier(index + 1)[1],
      ['Bronse', 'Bronse', 'Sølv', 'Sølv', 'Gull', 'Gull', 'Gull', 'Gull', 'Gull', 'Diamant'][index]);
  });
  assert.equal(daily.streaks(['2026-12-31', now], now).current, 2);
  assert.equal(daily.streaks([now, '2027-01-04'], '2027-01-04', true).current, 2);
  assert.equal(daily.streaks([now, '2027-01-04'], '2027-01-04').current, 1);
});

test('Poeng blir lagra éin gong, med trekk, og neste oppgåve må vere uferdig', () => {
  values.clear();
  const now = calendar.dateAt();
  daily.track('sudoku', now, 'error', 'same brett');
  daily.track('sudoku', now, 'error', 'same brett');
  daily.track('sudoku', now, 'hint', 'same hint');
  const score = daily.attemptScore('sudoku', now);
  assert.equal(score.points, 7);
  assert.equal(score.reasons.map(reason => reason.amount).join(','), '1,2');
  daily.store('sudoku', now, 'solved', null, score);
  daily.store('sudoku', now, 'solved', null, daily.score());
  daily.store('talsmia', now, 'started');
  daily.store('vidfaren', now, 'complete', 0, daily.score([10, 'Feil land']));
  const day = daily.records()[now];
  assert.equal(day.sudoku.score.points, 7);
  assert.equal(day.vidfaren.score.points, 0);
  assert.equal(day.vidfaren.result, 0);
  assert.equal(daily.points(day), 7);
  assert.equal(daily.nextTask('sudoku', day)[0], 'mathdoku');
  assert.equal(daily.nextTask('talsmia', day)[0], 'uvissaord');
  assert.equal(daily.tier(8)[2], 'gull');
  assert.equal(daily.tier(9)[2], 'gull');
  assert.equal(daily.tier(9, 9)[2], 'diamant');
  assert.equal(daily.goal('2026-12-31', day), 10);
  assert.equal(daily.goal('2026-12-31', { sjakknott: {} }), 9);
  assert.equal(daily.games.at(-1)[0], 'vyrderunden');
  assert.equal(daily.nextTask('sjakknott', day)[0], 'duldord');
  assert.equal(daily.href('cappydoku', 'sudoku/cappydoku.html', now), 'sudoku/cappydoku.html#dagens=' + now + '/cappydoku');
  assert.equal(daily.tier(8, daily.goal('2026-12-31', {}))[2], 'diamant');
});

test('Eitt år med faste, lovlege sjakkoppgåver og mattløysingar', async () => {
  const { dailyPuzzleId } = await import('../../sjakk/js/dagsnotter.mjs');
  const { uci } = await import('../../sjakk/js/game.mjs');
  const { Exercise } = await import('../../sjakk/js/exercises.mjs');
  const bank = new Map(json('sjakk/data/notter.json').puzzles.map(puzzle => [puzzle.id, puzzle]));
  const validated = new Set();
  for (let index = 0; index < 366; index++) {
    const date = dateAt(index);
    const weekday = daily.info(date).level;
    const id = dailyPuzzleId(calendar.ordinal(date), weekday);
    const item = bank.get(id);
    assert.equal(item?.mate, weekday < 3 ? 1 : 2, date);
    if (validated.has(id)) continue;
    validated.add(id);
    const exercise = new Exercise(item);
    let remaining = item.mate;
    while (!exercise.done && remaining-- > 0) {
      const [move] = exercise.answers();
      assert.ok(exercise.game.legal.map(uci).includes(move), id);
      exercise.move(move);
    }
    assert.ok(exercise.done && exercise.game.chess.isCheckmate(), id);
  }
  assert.ok(validated.size > 290);
});

test('Duldord gjev full pott til og med tredje forsøk og to poeng for fullført', () => {
  [10, 10, 10, 8, 6, 4].forEach((points, index) => {
    const score = daily.duldordScore(true, index + 1);
    assert.equal(score.points, points);
    assert.equal(score.reasons.length, points === 10 ? 0 : 1);
  });
  assert.equal(daily.duldordScore(false, 6).points, 2);
});

test('Duldord viser ny poengsum for lagra forsøk utan å skrive over historikken', () => {
  values.clear();
  const store = vm.runInContext('VyrdepilStorage', context);
  const old = daily.score([3, '3 feil ord']);
  for (const date of ['2026-12-31', '2027-01-01']) {
    store.recordDailyChallenge(date, 'duldord', daily.rank.solved, 4, old);
  }
  const days = daily.records();
  assert.equal(daily.points(days['2026-12-31']), 7);
  assert.equal(daily.points(days['2027-01-01']), 8);
  assert.ok(store.getDailyChallenges().every(entry => entry.score.points === 7));
});
