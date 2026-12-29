'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
require('../../js/vyrdepil-util.js');
require('../../dagens-utfordring/js/calendar.js');
for (const file of ['puzzles', 'constraints', 'search', 'logic', 'patterns', 'generate',
  'daily-bank', 'classic-weekdays', 'daily', 'guide-examples', 'guides', 'variant-cards', 'learn',
  'print-guides', 'print', 'exports']) require('../js/' + file + '.js');

const { puzzles, constraints, logic, search, generate, daily, guides } = Sudoku;
const basic = constraints.makeModel({ variant: 'classic' });
const total = values => values.reduce((sum, value) => sum + value, 0);

function connected(cells, layout) {
  const reached = new Set([cells[0]]);
  for (const cell of reached) {
    for (const neighbor of layout.adjacent[cell]) if (cells.includes(neighbor)) reached.add(neighbor);
  }
  return reached.size === cells.length;
}

function validateClue(clue, puzzle, model) {
  const values = clue.cells.map(cell => puzzle.solution[cell]);
  const [a, b] = values;
  switch (clue.type) {
    case 'cage': {
      assert.ok(connected(clue.cells, model));
      const operation = {
        '=': () => a, '+': () => total(values), '-': () => 2 * Math.max(...values) - total(values),
        'x': () => values.reduce((product, value) => product * value, 1),
        '/': () => Math.max(a, b) / Math.min(a, b)
      }[clue.operation];
      assert.equal(operation(), clue.total);
      if (puzzle.variant === 'killer') assert.equal(new Set(values).size, values.length);
      break;
    }
    case 'arrow':
      assert.equal(a, total(values.slice(1)));
      assert.ok(values.length >= 3);
      break;
    case 'thermo':
      assert.ok(values.slice(1).every((value, index) => value > values[index]));
      break;
    case 'dot':
      assert.ok(model.adjacent[clue.cells[0]].includes(clue.cells[1]));
      assert.equal(clue.color === 'white' ? Math.abs(a - b) : Math.max(a, b) / Math.min(a, b),
        clue.color === 'white' ? 1 : 2);
      break;
    case 'sandwich': {
      const i = Math.min(values.indexOf(1), values.indexOf(9));
      const j = Math.max(values.indexOf(1), values.indexOf(9));
      assert.equal(total(values.slice(i + 1, j)), clue.total);
      break;
    }
    default: assert.fail('Ukjend sporvariant');
  }
}

test('Skil mellom inga, éi og fleire løysingar, og eit søk som blei avbrote', () => {
  const model = constraints.makeModel({ variant: 'mini4' });
  const blank = Array(16).fill(0);
  assert.equal(search.solve(model, blank).count, 2);
  const duplicate = [...blank];
  duplicate[0] = duplicate[1] = 1;
  assert.equal(search.solve(model, duplicate).count, 0);
  const puzzle = generate('mini4', 'hard', 22);
  assert.equal(search.solve(model, puzzle.givens).count, 1);
  assert.equal(search.solve(model, blank, { nodeLimit: 1 }).aborted, true);
});

for (const variant of Object.values(puzzles.variants)) {
  test(variant.id + ' har nye og eintydige oppgåver på alle nivå', () => {
    const seen = new Set();
    assert.deepEqual(puzzles.levelsFor(variant.id), ['easy', 'medium', 'hard', 'extreme']);
    for (const level of puzzles.levelsFor(variant.id)) {
      for (const seed of [7, 19, 109, 431]) {
        const puzzle = generate(variant.id, level, seed, { excluded: seen });
        assert.ok(puzzle, variant.id + ' ' + level + ' ' + seed);
        const model = constraints.makeModel(puzzle);
        const result = search.solve(model, puzzle.givens);
        const report = logic.analyze(model, puzzle.givens);
        assert.equal(result.aborted, false);
        assert.equal(result.count, 1);
        assert.deepEqual(result.solution, puzzle.solution);
        assert.equal(report.status, 'solved');
        assert.equal(logic.difficulty(report.stats, variant), level);
        for (const group of model.groups) assert.equal(new Set(group.cells.map(cell => result.solution[cell])).size, model.size);
        for (const clue of puzzle.clues) validateClue(clue, puzzle, model);
        if (variant.family === 'math' || variant.id === 'killer') {
          const covered = puzzle.clues.flatMap(clue => clue.cells).sort((a, b) => a - b);
          assert.deepEqual(covered, model.cells);
        }
        if (variant.family === 'math' || puzzle.clues.length) {
          assert.equal(search.solve(constraints.makeModel({ variant: variant.id }), puzzle.givens).count, 2);
        }
        if (variant.id === 'jigsaw') {
          assert.equal(puzzle.regions.length, 9);
          assert.deepEqual(puzzle.regions.flat().sort((a, b) => a - b), model.cells);
          assert.ok(puzzle.regions.every(cells => cells.length === 9 && connected(cells, model)));
        }
        if (variant.id === 'samurai') {
          assert.equal(model.cells.length, 369);
          assert.ok(model.boards.filter((_, index) => index !== 2).some(board => {
            const alone = Array.from({ length: 81 }, (_, index) =>
              puzzle.givens[(board.y + Math.floor(index / 9)) * 21 + board.x + index % 9]);
            return search.solve(basic, alone).count === 2;
          }));
        }
        const identity = puzzles.fingerprint(puzzle);
        assert.ok(!seen.has(identity));
        seen.add(identity);
      }
    }
  });
}

test('Dagsoppgåvene er faste, eintydige og har rett nivå', () => {
  const start = Date.parse(daily.first + 'T00:00:00Z');
  const end = Date.parse(daily.last + 'T00:00:00Z');
  const seen = new Set();
  for (let time = start; time <= end; time += 86400000) {
    const key = new Date(time).toISOString().slice(0, 10);
    const puzzle = daily.puzzleFor(key);
    assert.equal(puzzle.givens.length, 81);
    assert.equal(search.solve(basic, puzzle.givens).count, 1);
    const report = logic.analyze(basic, puzzle.givens);
    assert.equal(report.status, 'solved');
    assert.equal(logic.difficulty(report.stats, basic.variant), puzzle.level);
    seen.add(puzzle.givens.join(''));
  }
  assert.equal(seen.size, (end - start) / 86400000 + 1);
  assert.equal(daily.puzzleFor('2027-02-30'), null);
  assert.equal(daily.puzzleFor('2026-11-30'), null);
});

test('Generatoren kan lage Sum-sudoku og Mathdoku med berre bur som spor', () => {
  for (const id of ['killer', 'math4', 'math6']) {
    const found = Array.from({ length: 18 }, (_, index) => generate(id, 'hard', index + 1))
      .find(puzzle => puzzle && puzzle.givens.every(value => !value));
    assert.ok(found, id);
    assert.equal(search.solve(constraints.makeModel(found), found.givens).count, 1);
  }
});

test('Datoen vekslar ved midnatt i Oslo både sommar og vinter', () => {
  assert.equal(daily.today(new Date('2026-12-02T22:59:59Z')), '2026-12-02');
  assert.equal(daily.today(new Date('2026-12-02T23:00:00Z')), '2026-12-03');
  assert.equal(daily.today(new Date('2027-06-01T21:59:59Z')), '2027-06-01');
  assert.equal(daily.today(new Date('2027-06-01T22:00:00Z')), '2027-06-02');
});

test('Alle opplæringssteg har eit aktivt mål og ulike svaralternativ', () => {
  for (const id of Object.keys(puzzles.variants)) {
    for (let stage = 0; stage < guides.forVariant(id).topics.length; stage++) {
      const demo = guides.demonstration(id, stage);
      assert.ok(demo.focus.includes(demo.target), id);
      assert.equal(demo.puzzle.givens[demo.target], 0);
      assert.ok(demo.choices.includes(demo.answer));
      assert.ok(demo.choices.length >= 2);
      assert.equal(new Set(demo.choices).size, demo.choices.length);
      assert.ok(demo.strategy.length > 10);
    }
  }
});

test('Opplæringa går frå 4 × 4 via 6 × 6 til 9 × 9 og har eitt fast, eintydig brett per variant', () => {
  const steps = Sudoku.learn.steps();
  const boards = steps.filter(step => step.practice).map(step => step.variant);
  assert.deepEqual(boards.slice(0, 3), ['mini4', 'mini6', 'classic']);
  assert.deepEqual([...boards].sort(), Object.keys(puzzles.variants).sort());
  for (const variant of boards) {
    const puzzle = Sudoku.guideExamples[variant];
    const result = search.solve(constraints.makeModel(puzzle), puzzle.givens);
    assert.ok(puzzle.givens.some(value => !value));
    assert.equal(result.count, 1);
    assert.deepEqual(result.solution, puzzle.solution);
  }
});

test('Mathdoku har døme for alle fire rekneartar og treng sine eigne grunnreglar', () => {
  const topics = ['+', '-', 'x', '/'];
  for (const variant of ['math4', 'math6', 'math9']) {
    for (const [stage, operation] of topics.entries()) {
      const demo = guides.demonstration(variant, stage);
      assert.equal(demo.clues[0].operation, operation);
      assert.ok(demo.equation.includes(['+', '−', '×', '÷'][stage]));
    }
  }
  const mixed = [{ puzzle: { variant: 'math4' } }, { puzzle: { variant: 'killer' } }];
  assert.equal(Sudoku.print.includeBasics(mixed, new Set(['math'])), false);
  assert.equal(Sudoku.print.includeBasics(mixed, new Set(['killer'])), true);
});

test('ZIP legg berre ved valde reglar og fasit for dei valde oppgåvene', () => {
  const bank = Sudoku.guideExamples;
  const entries = [{ puzzle: bank.classic, number: 2 }, { puzzle: bank.math4, number: 4 },
    { puzzle: bank.math6, number: 5 }, { puzzle: bank.samurai, number: 9 }];
  const list = (rules, answerKey) =>
    Sudoku.exports.zipImages(entries, new Set(rules), answerKey).map(([name]) => name);
  const base = entries.map(({ puzzle, number }) => Sudoku.exports.filename(puzzle, number));
  assert.deepEqual(list([], false), base);
  assert.deepEqual(list(['math', 'jigsaw'], false), [...base, 'reglar/01-mathdoku.png']);

  const answers = base.map(name => 'fasit/' + name.replace('.png', '-fasit.png'));
  assert.deepEqual(list([], true), [...base, ...answers]);
  assert.deepEqual(list(['classic', 'math', 'samurai'], true),
    [...base, 'reglar/01-grunnreglar.png', 'reglar/02-mathdoku.png', 'reglar/03-samurai-sudoku.png', ...answers]);

  const guides = Sudoku.print.instructionsFor(entries, new Set(['math']));
  assert.equal(guides.basics, null);
  const math = guides.byFamily.get('math');
  assert.equal(math.examples.length, 4);
  assert.match(math.rules[0], /4 × 4.*6 × 6/);
});

test('Skjult rekneart brukar alle lovlege talkombinasjonar utan å telje same talbrett fleire gonger', () => {
  const cage = (cells, total, operation) => ({ type: 'cage', cells, total, operation });
  const model = constraints.makeModel({ variant: 'math4', hideOperation: true, clues: [cage([0, 1], 3, '+')] });
  const check = (model, cells, digits) => {
    const board = Array(16).fill(0);
    cells.forEach((cell, i) => { board[cell] = digits[i]; });
    const result = search.solve(model, board, { limit: 1 });
    assert.equal(result.aborted, false);
    return result.count;
  };
  for (const digits of [[1, 2], [1, 3], [1, 4], [3, 1]]) {
    assert.equal(check(model, [0, 1], digits), 1);
  }
  assert.equal(check(model, [0, 1], [2, 4]), 0);

  const bent = constraints.makeModel({
    variant: 'math4', hideOperation: true, clues: [cage([0, 1, 5], 4)]
  });
  assert.equal(check(bent, [0, 1, 5], [1, 2, 1]), 1);
  assert.equal(check(bent, [0, 1, 5], [1, 2, 2]), 0);
  const long = constraints.makeModel({
    variant: 'math4', hideOperation: true, clues: [cage([0, 1, 2], 6), cage([3], 4)]
  });
  assert.equal(long.constraints[0].tuples.length, 6 * 3); // 1 + 2 + 3 og 1 × 2 × 3
  assert.equal(check(long, [0, 1, 2, 3], [1, 2, 3, 4]), 1);
  assert.equal(check(long, [0, 1, 2, 3], [2, 3, 4, 1]), 0);

  // A pre-existing board loses uniqueness if its displayed operators are removed.
  const shown = {
    variant: 'math4', level: 'hard', givens: Array(16).fill(0),
    clues: [
      { type: 'cage', cells: [10, 14, 15], operation: 'x', total: 12 },
      { type: 'cage', cells: [2, 6], operation: '-', total: 2 },
      { type: 'cage', cells: [4, 8], operation: '/', total: 3 },
      { type: 'cage', cells: [12, 13], operation: '-', total: 1 },
      { type: 'cage', cells: [3, 7, 11], operation: 'x', total: 6 },
      { type: 'cage', cells: [5, 9], operation: '/', total: 2 },
      { type: 'cage', cells: [0, 1], operation: '+', total: 7 },
    ]
  };
  assert.equal(search.solve(constraints.makeModel(shown), shown.givens).count, 1);
  const hidden = { ...shown, hideOperation: true };
  assert.equal(search.solve(constraints.makeModel(hidden), shown.givens).count, 2);
  assert.notEqual(puzzles.fingerprint(shown), puzzles.fingerprint(hidden));
  const stripped = { ...hidden, clues: hidden.clues.map(({ type, cells, total }) => ({ type, cells, total })) };
  assert.equal(puzzles.fingerprint(hidden), puzzles.fingerprint(stripped));
});

for (const id of ['math4', 'math6', 'math9']) {
  test(id + ' lagar begge modusar på alle nivå og krev slutningar på tvers av bur på Ekstrem', () => {
    const seen = new Set();
    const sizes = new Set();
    for (const hideOperation of [false, true]) {
      for (const level of puzzles.levelsFor(id)) {
        for (const seed of [1, 7, 14, 19, 59, 109, 431, 2027]) {
          const puzzle = generate(id, level, seed, { hideOperation });
          assert.ok(puzzle, [id, level, seed, hideOperation].join(' '));
          assert.deepEqual(generate(id, level, seed, { hideOperation }), puzzle);
          assert.equal(Boolean(puzzle.hideOperation), hideOperation);
          assert.ok(puzzle.clues.every(clue => Object.hasOwn(clue, 'operation') !== hideOperation));
          const model = constraints.makeModel(puzzle);
          const solved = search.solve(model, puzzle.givens);
          assert.equal(solved.aborted, false);
          assert.equal(solved.count, 1);
          assert.deepEqual(solved.solution, puzzle.solution);
          const report = logic.analyze(model, puzzle.givens);
          assert.equal(report.status, 'solved');
          assert.equal(logic.difficulty(report.stats, model.variant), level);
          const basic = logic.analyze(model, puzzle.givens, false, { crossCages: false });
          assert.equal(basic.status, level === 'extreme' ? 'stuck' : 'solved');
          const fingerprint = puzzles.fingerprint(puzzle);
          assert.ok(!seen.has(fingerprint));
          seen.add(fingerprint);
          if (level !== 'extreme') continue;
          assert.ok(puzzle.givens.every(value => value === 0));
          const lengths = puzzle.clues.map(clue => clue.cells.length);
          assert.ok(Math.max(...lengths) >= 4 && Math.max(...lengths) <= 5);
          lengths.forEach(length => sizes.add(length));
        }
      }
    }
    assert.ok(sizes.has(5));
    assert.equal(generate(id, 'extreme', 1, { attempts: 0 }), null);
    const puzzle = generate(id, 'extreme', 7);
    const replacement = generate(id, 'extreme', 7, { excluded: new Set([puzzles.fingerprint(puzzle)]) });
    assert.ok(replacement && puzzles.fingerprint(replacement) !== puzzles.fingerprint(puzzle));
  });
}

test('Mathdoku 9 × 9 har berre rad- og kolonnereglar, og store bur bevarer alle gyldige talkombinasjonar', () => {
  const cells = [0, 1, 2, 10, 19];
  const tuple = [6, 9, 5, 6, 3]; // Like seksarar i kvar si rad og kolonne.
  const givens = Array(81).fill(0);
  const total = tuple.reduce((product, digit) => product * digit, 1);
  const cage = { type: 'cage', cells, total };
  const model = constraints.makeModel({ variant: 'math9', hideOperation: true, clues: [cage] });
  assert.equal(model.size, 9);
  assert.deepEqual(model.boxes, []);
  assert.equal(model.groups.length, 18);
  assert.ok(!model.peers[0].includes(10));
  const expected = [];
  function visit(values) {
    if (values.length === cells.length) {
      if (values.reduce((sum, value) => sum + value, 0) === cage.total
        || values.reduce((product, value) => product * value, 1) === cage.total) {
        expected.push(...values.map(constraints.bit));
      }
      return;
    }
    const cell = cells[values.length];
    for (let digit = 1; digit <= 9; digit++) {
      if (values.some((value, i) => value === digit && (
        Math.floor(cells[i] / 9) === Math.floor(cell / 9) || cells[i] % 9 === cell % 9))) continue;
      visit([...values, digit]);
    }
  }
  visit([]);
  assert.deepEqual(Array.from(model.constraints[0].tuples), expected);
  cells.forEach((cell, i) => { givens[cell] = tuple[i]; });
  assert.equal(search.solve(model, givens, { limit: 1 }).count, 1);

  const entries = ['math4', 'math6', 'math9'].map(variant => ({ puzzle: { variant } }));
  const guide = Sudoku.print.instructionsFor(entries, new Set(['math'])).byFamily.get('math');
  assert.match(guide.rules[0], /4 × 4.*6 × 6.*9 × 9.*1–9/);
});
