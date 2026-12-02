'use strict';

const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

global.window = global;
require('../../js/vyrdepil-util.js');
require('../../tidvis/js/time.js');
require('../../duldord/js/state.js');
for (const file of ['puzzles', 'constraints', 'search', 'logic']) require('../../sudoku/js/' + file + '.js');
for (const file of ['calendar', 'round', 'schedule', 'puzzles', 'words']) require('../js/' + file + '.js');
vm.runInThisContext(readFileSync(resolve(__dirname, '../../talsmia/js/game.js'), 'utf8'));

const bank = require('../data/oppgavebank.json');
const date = '2026-11-30';
const types = ['duldord', 'frodebrett', 'kims', 'ordaklok', 'ordsmia', 'sudoku', 'talsmia', 'tidvis', 'vidfaren'];
const days = (first, count) => Array.from({ length: count }, (_, i) =>
  new Date((DagensCalendar.ordinal(first) + i) * 86400000).toISOString().slice(0, 10));

test('Dagsdatoen skiftar ved norsk midnatt, også i sommartida', () => {
  assert.equal(DagensCalendar.dateAt('2026-12-02T22:59:59Z'), '2026-12-02');
  assert.equal(DagensCalendar.dateAt('2026-12-02T23:00:00Z'), '2026-12-03');
  assert.equal(DagensCalendar.dateAt('2027-06-30T21:59:59Z'), '2027-06-30');
  assert.equal(DagensCalendar.dateAt('2027-06-30T22:00:00Z'), '2027-07-01');
});

test('Seks faste oppgåver kvar dag, Frødebrett alltid og alle spel innom kvar veke', () => {
  const weeks = days(date, 70);
  let previous;
  for (let start = 0; start < weeks.length; start += 7) {
    const rotation = new Set();
    for (const day of weeks.slice(start, start + 7)) {
      const set = DagensSchedule.schedule(day, bank);
      assert.deepEqual(set, DagensSchedule.schedule(day, structuredClone(bank)));
      assert.notDeepEqual(set, previous);
      assert.equal(set.length, 6);
      assert.equal(new Set(set.map(task => task.kind)).size, 6);
      assert.equal(set.filter(task => task.kind === 'frodebrett').length, 1);
      set.forEach(task => rotation.add(task.kind));
      previous = set;
    }
    assert.deepEqual([...rotation].sort(), types);
  }
});

test('Oppgåvene har gyldige brikker, klokkeslett og svaralternativ', () => {
  for (const day of days(date, 365)) {
    for (const task of DagensSchedule.schedule(day, bank)) {
      if (task.options) {
        assert.equal(task.options.length, 4);
        assert.equal(new Set(task.options).size, 4);
        assert.ok(task.options.includes(task.answer));
      }
      if (task.kind === 'kims') {
        assert.equal(new Set(task.board.map(tile => tile[0])).size, 9);
        assert.equal(new Set(task.hidden).size, 3);
        assert.equal(new Set(task.tiles.map(tile => tile[0])).size, 6);
        for (const index of task.hidden) assert.ok(task.tiles.includes(task.board[index]));
        assert.equal(task.tiles.filter(tile => !task.board.includes(tile)).length, 3);
      }
      if (task.kind === 'talsmia') {
        assert.equal(new Set(task.tiles).size, 5);
        assert.ok(task.used.every(tile => task.tiles.includes(tile)));
        const form = DagensPuzzles.fillExpression(task.form, task.used)
          .replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
        assert.equal(Game.parseAndEvaluate(form, task.tiles).value, task.target);
      }
      if (task.kind === 'ordsmia') {
        assert.notEqual(task.letters.join(''), task.answer);
        assert.equal(task.letters.slice().sort().join(''), [...task.answer].sort().join(''));
      }
      if (task.kind === 'vidfaren') assert.ok(existsSync(resolve(__dirname, '..', task.image)));
    }
  }
});

test('Fire Duldord-gjett gjev nøyaktig éi løysing over heile ordlista', () => {
  const dictionary = require('../../duldord/data/gjettbare.json').ord;
  for (const { answer, guesses } of bank.duldord) {
    assert.equal(new Set(guesses).size, 4);
    let candidates = dictionary;
    for (const guess of guesses) {
      assert.ok(guess !== answer && dictionary.includes(guess));
      const pattern = DuldordState.scoreGuess(guess, answer).join('');
      candidates = candidates.filter(word => DuldordState.scoreGuess(guess, word).join('') === pattern);
    }
    assert.deepEqual(candidates, [answer]);
  }
});

test('Ordsmia-orda er eintydige og Mathdoku-bretta er 4 × 4 med middels vanskegrad', () => {
  const signature = word => [...word].sort().join('');
  const counts = new Map(bank.anagrams.map(word => [signature(word), 0]));
  for (const word of new Set(require('../../ordsmia/norsk_ordliste.json').ord.map(word => word.toLowerCase()))) {
    if (word.length < 6 || word.length > 8) continue;
    const key = signature(word);
    if (counts.has(key)) counts.set(key, counts.get(key) + 1);
  }
  for (const count of counts.values()) assert.equal(count, 1);
  for (const puzzle of bank.sudoku) {
    const model = Sudoku.constraints.makeModel(puzzle);
    const result = Sudoku.search.solve(model, puzzle.givens);
    assert.equal(model.size, 4);
    assert.equal(result.count, 1);
    assert.deepEqual(result.solution, puzzle.solution);
    const report = Sudoku.logic.analyze(model, puzzle.givens);
    assert.equal(Sudoku.logic.difficulty(report.stats, model.variant), 'medium');
  }
});

test('Nyheitsspørsmål går føre reserve for den eine datoen', () => {
  const question = { question: 'Kva dag er det?', answer: 'Måndag', options: ['Måndag', 'Tysdag', 'Onsdag', 'Torsdag'] };
  const select = (day, news) => DagensSchedule.schedule(day, bank, news).find(task => task.kind === 'frodebrett');
  assert.equal(select(date, { [date]: question }).question, question.question);
  assert.equal(select('2026-12-01', { [date]: question }).question, select('2026-12-01').question);
});

test('Speltid, utfall og tillegg blir samla éin gong per steg', () => {
  const run = DagensRound.create(date, DagensSchedule.schedule(date, bank));
  for (const task of run.tasks) {
    DagensRound.begin(run);
    run.step.elapsed = task.kind === 'kims' ? 11000 : 4000;
    run.step.added = 5;
    DagensRound.finish(run, 'correct', 'Ferdig', 10);
    DagensRound.finish(run, 'correct', 'Ferdig', 999);
    DagensRound.next(run);
  }
  assert.equal(run.phase, 'result');
  assert.deepEqual(DagensRound.totals(run), { elapsed: 24000, added: 90, total: 114000 });
  assert.equal(DagensRound.numberPenalty(24, 21), 13);
  assert.equal(DagensRound.numberPenalty(24, 24), 0);
  assert.equal(DagensRound.numberPenalty(24, 110), 40);
  assert.equal(DagensRound.numberPenalty(24, null), 40);
  assert.equal(DagensWords.insertedErrors('', 'zc', 'abc'), 2);
  assert.equal(DagensWords.insertedErrors('zac', 'zbc', 'abc'), 0);
  assert.equal(DagensWords.insertedErrors('zbc', 'bc', 'abc'), 0);
});
