'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
require('../../js/vyrdepil-util.js');
for (const file of ['puzzles', 'constraints', 'search', 'logic', 'patterns', 'generate',
  'share', 'daily-bank', 'daily', 'guide-examples']) require('../js/' + file + '.js');

const { share, puzzles, search, constraints, generate } = Sudoku;
const token = (data, version = 2) => '#oppgave=' + version + '.' + Buffer.from(JSON.stringify(data)).toString('base64url');
const unpack = hash => JSON.parse(Buffer.from(hash.slice('#oppgave=1.'.length), 'base64url'));

function roundTrip(puzzle) {
  const hash = share.encode({ ...puzzle, state: { values: 'utfylling', notes: 'private notat' } });
  assert.match(hash, /^#oppgave=[12]\.[A-Za-z0-9_-]+$/);
  assert.equal(hash.startsWith('#oppgave=2.'), Boolean(puzzle.longSubtraction));
  assert.ok(hash.length <= 8192);
  const { solution, ...visible } = puzzle;
  const decoded = share.decode(hash);
  assert.deepEqual(decoded, visible);
  const found = search.solve(constraints.makeModel(decoded), decoded.givens, { nodeLimit: 10000, timeLimit: 1800 });
  assert.equal(found.count, 1);
  assert.equal(found.aborted, false);
  if (solution) assert.deepEqual(found.solution, solution);
  return hash;
}

test('Kan dele alle variantar og nivå, faste øvingsbrett og ei dagsoppgåve', () => {
  for (const variant of Object.keys(puzzles.variants)) {
    for (const level of puzzles.levelsFor(variant)) {
      roundTrip(generate(variant, level, 19));
    }
    roundTrip(Sudoku.guideExamples[variant]);
  }
  roundTrip(Sudoku.daily.puzzleFor(Sudoku.daily.first));
});

test('Skjult Mathdoku deler måltala, utan skjulte rekneartar, fasit eller spelartilstand', () => {
  for (const variant of ['math4', 'math6', 'math9']) {
    const puzzle = generate(variant, 'extreme', 109, { hideOperation: true });
    const hash = roundTrip(puzzle);
    assert.ok(unpack(hash)[5].every(record => record.length === 2));
    const old = { ...puzzle, clues: puzzle.clues.map(clue => ({ ...clue, operation: '+' })) };
    assert.equal(share.encode(old), hash);
  }
});

test('Avviser ukjende versjonar, for store lenkjer og brot på definisjonen', () => {
  const sample = share.encode(generate('math9', 'hard', 19, { hideOperation: true }));
  assert.equal(share.decode(sample.replace('#oppgave=2.', '#oppgave=3.')), null);
  assert.equal(share.decode('#oppgave=1.' + 'Y'.repeat(8192)), null);
  assert.equal(share.decode('#oppgave=1.***'), null);
  const label = unpack(sample);
  label[5][0].push('x');
  assert.equal(share.decode(token(label)), null);

  const duplicate = unpack(sample);
  duplicate[5][0][0] = [0, 0];
  assert.equal(share.decode(token(duplicate)), null);

  const wrongTotal = unpack(sample);
  wrongTotal[5][0][1] = 999999;
  assert.equal(share.decode(token(wrongTotal)), null);

  const wrongRegion = unpack(share.encode(Sudoku.guideExamples.jigsaw));
  wrongRegion[4][0][0] = wrongRegion[4][1][0];
  assert.equal(share.decode(token(wrongRegion, 1)), null);

  const badSamurai = unpack(share.encode(Sudoku.guideExamples.samurai));
  const inactive = puzzles.makeLayout('samurai').active.indexOf(0);
  badSamurai[2] = badSamurai[2].slice(0, inactive) + '2' + badSamurai[2].slice(inactive + 1);
  assert.equal(share.decode(token(badSamurai, 1)), null);

  const extra = unpack(sample);
  extra.push({ solution: [] });
  assert.equal(share.decode(token(extra)), null);
});


test('Versjon 1 opnar ei eldre skjult oppgåve, og versjon 2 krev positive måltal', () => {
  const hash = "#oppgave=1.WyJtYXRoNCIsImhhcmQiLCIwMDAzMDAwMjAwMDAyMzEwIiwxLFtdLFtbWzE0LDE1XSw1XSxbWzksMTIsMTNdLDddLFtbMCw0XSwzXSxbWzMsN10sMV0sW1sxMCwxMV0sMl0sW1sxLDIsNV0sOF0sW1s2XSw0XSxbWzhdLDRdXV0";
  const old = share.decode(hash);
  assert.ok(old.hideOperation);
  assert.equal(old.longSubtraction, undefined);
  assert.equal(share.encode(old), hash);
  assert.equal(search.solve(constraints.makeModel(old), old.givens).count, 1);

  const puzzle = generate('math9', 'medium', 27);
  const visible = share.encode(puzzle);
  assert.ok(visible.startsWith('#oppgave=2.'));
  assert.equal(share.decode(visible.replace('#oppgave=2.', '#oppgave=1.')), null);
  for (const total of [0, -1]) {
    const bad = unpack(visible);
    const cage = bad[5].find(([cells, , operation]) => cells.length >= 3 && operation === '-');
    cage[1] = total;
    assert.equal(share.decode(token(bad)), null);
  }
});
