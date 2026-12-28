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
for (const file of ['calendar', 'round', 'schedule', 'puzzles', 'word-input', 'words']) require('../js/' + file + '.js');
require('../../js/dagens-samling.js');
vm.runInThisContext(readFileSync(resolve(__dirname, '../../talsmia/js/game.js'), 'utf8'));

const original = require('../data/oppgavebank.json');
const extra = require('../data/tillegg-v2.json');
const bank = DagensSchedule.bankFor(DagensSchedule.v2Start, original, extra);
const schedule = (day, news) => DagensSchedule.schedule(day, original, news, extra);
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
      const set = schedule(day);
      assert.deepEqual(set, DagensSchedule.schedule(day, structuredClone(original), {}, structuredClone(extra)));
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
    for (const task of schedule(day)) {
      if (['tidvis', 'vidfaren', 'frodebrett'].includes(task.kind)) {
        const expected = day < '2026-12-29' || task.kind === 'frodebrett' ? 4
          : [2, 3, 3, 4, 4, 5, 5][DagensSamling.info(day).level];
        assert.equal(task.questions.length, expected);
        assert.equal(new Set(task.questions.map(question => question.question ?? question.answer)).size, expected);
        for (const question of task.questions) {
          assert.equal(question.options.length, 4);
          assert.equal(new Set(question.options).size, 4);
          assert.ok(question.options.includes(question.answer));
          if (task.kind === 'vidfaren') assert.ok(existsSync(resolve(__dirname, '..', question.image)));
        }
      }
      if (task.kind === 'kims') {
        assert.equal(new Set(task.board.map(tile => tile[0])).size, 9);
        const blanks = day < '2026-12-29' ? 3 : [2, 2, 3, 3, 4, 4, 5][DagensSamling.info(day).level];
        assert.equal(new Set(task.hidden).size, blanks);
        assert.equal(new Set(task.tiles.map(tile => tile[0])).size, blanks + 3);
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
        assert.deepEqual(task.questions.map(question => question.answer.length), [5, 7]);
        for (const { letters, answer } of task.questions) {
          assert.notEqual(letters.join(''), answer);
          assert.equal(letters.slice().sort().join(''), [...answer].sort().join(''));
        }
      }
    }
  }
});

test('Fire Duldord-gjett gjev nøyaktig éi løysing utan å vise meir enn to bokstavplassar', () => {
  const dictionary = require('../../duldord/data/gjettbare.json').ord;
  for (const { answer, guesses } of bank.duldord) {
    assert.equal(new Set(guesses).size, 4);
    let candidates = dictionary;
    const green = new Set();
    for (const [index, guess] of guesses.entries()) {
      assert.ok(guess !== answer && dictionary.includes(guess));
      const pattern = DuldordState.scoreGuess(guess, answer);
      pattern.forEach((mark, place) => { if (mark === 'correct') green.add(place); });
      candidates = candidates.filter(word => DuldordState.scoreGuess(guess, word).join(',') === pattern.join(','));
      if (index < guesses.length - 1) assert.ok(candidates.length > 1, 'Oppgåva treng alle fire gjetta.');
    }
    assert.deepEqual(candidates, [answer]);
    assert.ok(green.size <= 2);
  }
});

test('Ordsmia-orda er eintydige og Mathdoku-bretta er 4 × 4 med middels vanskegrad', () => {
  const signature = word => [...word].sort().join('');
  const counts = new Map([...bank.anagrams, bank.examples.ordsmia.answer].map(word => [signature(word), 0]));
  for (const word of new Set(require('../../ordsmia/norsk_ordliste.json').ord.map(word => word.toLowerCase()))) {
    if (word.length !== 5 && word.length !== 7) continue;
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

test('Alle oppgåvetypar har eigne prøvedøme', () => {
  assert.deepEqual(Object.keys(bank.examples).sort(), types);
  const { duldord, frodebrett, kims, ordaklok, ordsmia, sudoku, talsmia, tidvis, vidfaren } = bank.examples;
  assert.ok(!bank.duldord.some(task => task.answer === duldord.answer));
  const dictionary = require('../../duldord/data/gjettbare.json').ord;
  const patterns = duldord.guesses.map(guess => DuldordState.scoreGuess(guess, duldord.answer).join(','));
  assert.deepEqual(dictionary.filter(word => duldord.guesses.every((guess, i) =>
    DuldordState.scoreGuess(guess, word).join(',') === patterns[i])), [duldord.answer]);
  assert.ok(!bank.anagrams.includes(ordsmia.answer));
  assert.equal(ordsmia.letters.slice().sort().join(''), [...ordsmia.answer].sort().join(''));
  assert.ok(bank.english.every(([, answer]) => answer !== ordaklok.answer));
  assert.equal(tidvis.answer, TidvisTime.toDigital(tidvis.time));
  assert.equal(talsmia.target, Game.parseAndEvaluate('(1 + 5) * 2', talsmia.tiles).value);
  assert.equal(sudoku.givens.filter(value => !value).length, 2);
  assert.equal(Sudoku.search.solve(Sudoku.constraints.makeModel(sudoku), sudoku.givens).count, 1);
  assert.ok(!bank.flags.some(flag => flag.name === vidfaren.answer));
  assert.ok(existsSync(resolve(__dirname, '..', vidfaren.image)));
  assert.ok(!bank.quiz.some(item => item.question === frodebrett.question));
  assert.equal(kims.hidden.length, 3);
  assert.equal(kims.tiles.length, 6);
  for (const index of kims.hidden) assert.ok(kims.tiles.some(tile => tile[0] === kims.board[index][0]));
});

test('Eitt nyheitsspørsmål går fyrst, med tre ulike spørsmål frå banken', () => {
  const question = { question: 'Kva dag er det?', answer: 'Måndag', options: ['Måndag', 'Tysdag', 'Onsdag', 'Torsdag'] };
  const select = (day, news) => schedule(day, news).find(task => task.kind === 'frodebrett');
  const questions = select(date, { [date]: question }).questions;
  assert.equal(questions.length, 4);
  assert.equal(questions[0].question, question.question);
  assert.ok(questions.slice(1).every(item => bank.quiz.some(reserve => reserve.question === item.question)));
  assert.deepEqual(select('2026-12-01', { [date]: question }), select('2026-12-01'));
  const duplicate = { ...question, question: select(date).questions[0].question };
  assert.equal(new Set(select(date, { [date]: duplicate }).questions.map(item => item.question)).size, 4);
});

test('Speltid, utfall og tillegg blir samla éin gong per steg', () => {
  const run = DagensRound.create(date, schedule(date));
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
  assert.equal(DagensRound.KIMS_MISS, 5);
  assert.equal(DagensRound.LETTER_MISS, 5);
  assert.equal(DagensWords.insertedErrors('', 'zc', 'abc'), 2);
  assert.equal(DagensWords.insertedErrors('zac', 'zbc', 'abc'), 0);
  assert.equal(DagensWords.insertedErrors('zbc', 'bc', 'abc'), 0);
});

test('Fleire hint og delutfall kan førast vidare når spelet blir opna att', () => {
  const run = DagensRound.create(date, schedule(date));
  DagensRound.begin(run);
  const options = [[0, 'Fyrste bokstav.'], [1, 'Andre bokstav.']];
  const first = DagensRound.nextHint(run.step, 'ordsmia:0', options);
  run.step.hints.push(first.key);
  run.step.added += DagensRound.HINT;
  const resumed = structuredClone(run);
  assert.equal(DagensRound.nextHint(resumed.step, 'ordsmia:0', options).key, 'ordsmia:0:1');
  assert.equal(DagensRound.nextHint(resumed.step, 'ordsmia:1', options).key, 'ordsmia:1:0');
  assert.equal(DagensRound.nextHint({ hints: ['ordsmia:0:0', 'ordsmia:0:1'] }, 'ordsmia:0', options), null);
  assert.equal(DagensRound.nextHint({ hinted: true, message: 'Fyrste bokstav. +15 sekund.' }, 'ordsmia:0', options).key, 'ordsmia:0:1');
  DagensRound.finish(resumed, 'skipped', '', 55, { outcomes: ['skipped', 'correct'] });
  assert.deepEqual(resumed.results[0].detail.outcomes, ['skipped', 'correct']);
  assert.equal(resumed.results[0].added, 70);
});

test('Tid og løyste steg avgjer nivå, og alle ni nivåa har ei illustrasjon', () => {
  const run = DagensRound.create(date, schedule(date));
  run.results = run.tasks.map(() => ({ outcome: 'correct', elapsed: 0, added: 0 }));
  for (const [rank, seconds] of [50, 60, 80, 100, 118, 135, 150, 180, 210].entries()) {
    run.results[0].elapsed = seconds * 1000;
    assert.equal(DagensRound.result(run, 100).rank, rank);
  }
  run.results[0].outcome = 'wrong';
  run.results[0].elapsed = 6000;
  assert.equal(DagensRound.result(run, 100).rank, 4);
  assert.equal(DagensRound.levels.length, 9);
  for (const level of DagensRound.levels) {
    assert.ok(existsSync(resolve(__dirname, '../resources/resultat', level.image + '.png')), level.name);
  }
});


test('Publiserte dagsrundar har same byte som på main ved 1b0b1bd', () => {
  const hashes = {
    "2026-11-29": "2b38cc076ef6ca7de4c7ff28217a1c99b007efa357549a5b088d4bed0a6a9fbf",
    "2026-11-30": "32df4134c2ee0f4f2604317bd1e0a960e818053f1b4d6f6ff9e738f24a5d983c",
    "2026-12-01": "162ff74d8e18ba31fd48ffe83dd8157e325958d4660c99f67a0523ec97a1bd17",
    "2026-12-02": "44d238ba355c2a065f4d043021b02cb47b4d514bf21c18e7b96c53390cd9d63d",
    "2026-12-03": "c54219a97ab68ef87f494728d68f9c4de77ff381c0b87b240d52dea4a153ee24",
    "2026-12-04": "1331ff7cbe34c4b6229bf3c4116541fcc2ebfe7f478a7d2313987fd060e9b1a7",
    "2026-12-05": "52e1f17908dbf5de2c88633cc9bf1a6a0eab710283546fa38d3909c9d73065db",
    "2026-12-06": "bac070bf0bf1f0f38d492bc5c47bd5d5738912925e5d916daffcb6d53b034d89",
  };
  for (const [day, expected] of Object.entries(hashes)) {
    const bytes = JSON.stringify(schedule(day));
    assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'), expected, day);
  }
});

test('Banken skiftar ved Oslo-midnatt, med seks faste oppgåver for kvar spelar', () => {
  const previous = DagensCalendar.dateAt('2026-12-06T22:59:59Z');
  const next = DagensCalendar.dateAt('2026-12-06T23:00:00Z');
  assert.equal(next, DagensSchedule.v2Start);
  assert.equal(DagensSchedule.bankFor(previous, original, extra), original);
  assert.equal(DagensSchedule.bankFor(next, original, extra).version, 2);
  for (const [key, identity] of Object.entries({
    duldord: item => item.answer, anagrams: word => word, sudoku: item => JSON.stringify(item.clues),
    flags: flag => flag.name, english: pair => pair[1], quiz: item => item.question
  })) {
    assert.equal(new Set(bank[key].map(identity)).size, original[key].length * 2, key);
  }
  for (const item of extra.flags) {
    assert.ok(item.alt && item.credit.author && item.credit.license && item.credit.source.endsWith(item.image.split('/').pop()));
    assert.ok(existsSync(resolve(__dirname, '..', item.image)));
  }
});

function checkAnalogQuestion({ time, answer, options }) {
  const position = digital => {
    const [hour, minute] = digital.split(':').map(Number);
    return (hour % 12) * 60 + minute;
  };
  assert.equal(options.length, 4);
  assert.equal(options.filter(option => option === answer).length, 1);
  assert.equal(position(answer), (time.h % 12) * 60 + time.m);
  assert.equal(new Set(options.map(position)).size, 4);
}

test('Fire ulike visarstillingar før og etter overgangen', () => {
  for (const day of days(date, 7 + 366)) {
    const task = schedule(day).find(item => item.kind === 'tidvis');
    task?.questions.forEach(checkAnalogQuestion);
  }
  checkAnalogQuestion(original.examples.tidvis);
});

test('Versjon 2 fyller på om føreslegne svar viser same klokkeslett på urskiva', t => {
  t.mock.method(TidvisTime, 'distractorTimes', time => [
    { h: (time.h + 12) % 24, m: time.m }, { h: 0, m: 15 }, { h: 12, m: 15 }
  ]);
  for (const day of days(DagensSchedule.v2Start, 14)) {
    schedule(day).find(task => task.kind === 'tidvis')?.questions.forEach(checkAnalogQuestion);
  }
});
