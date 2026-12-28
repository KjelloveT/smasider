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

test('Eitt års fasitar for kvar av dei åtte utfordringane', async () => {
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
      ['Bronse', 'Bronse', 'Sølv', 'Sølv', 'Gull', 'Gull', 'Gull', 'Diamant'][index]);
  });
  assert.equal(daily.streaks(['2026-12-31', now], now).current, 2);
  assert.equal(daily.streaks([now, '2027-01-04'], '2027-01-04', true).current, 2);
  assert.equal(daily.streaks([now, '2027-01-04'], '2027-01-04').current, 1);
});
