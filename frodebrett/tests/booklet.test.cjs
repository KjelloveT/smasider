const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const engine = vm.createContext({ window: {} });
for (const script of ['state', 'hints', 'images', 'booklet']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', script + '.js'), 'utf8'),
    Object.assign(engine, { Vy: {} }));
}
const { collect } = engine.window.FB.Booklet;
const plain = value => JSON.parse(JSON.stringify(value));
const image = 'json/standard-media/0123456789abcdef01234567.webp';

test('keeps playable board cells in order, includes the finale and does not change the board', () => {
  const quiz = {
    title: '  Natur  ',
    categories: [
      { name: 'Tom', questions: [{ points: 100, answer: '', question: '' }] },
      { name: 'Dyr', questions: [
        { points: 200, question: 'Kva dyr sym?', answer: 'Sel' },
        { points: 100, image, answer: 'Elg' },
        { points: 300, question: 'Uferdig' },
        { points: 700, question: 'Ikkje ei brettcelle', answer: 'Nei' }
      ] }
    ],
    final: { category: 'Skogen', question: 'Kva veks her?', answer: 'Furu' }
  };
  const before = plain(quiz);
  const booklet = plain(collect(quiz));
  assert.equal(booklet.title, 'Natur');
  assert.deepEqual(booklet.groups.map(group => group.title), ['Dyr', 'Finale: Skogen']);
  assert.deepEqual(booklet.groups.flatMap(group => group.questions.map(q => [q.number, q.answer])), [[1, 'Elg'], [2, 'Sel'], [3, 'Furu']]);
  assert.equal(booklet.groups[0].questions[0].image, image);
  assert.deepEqual(quiz, before);
});

test('uses only distinct, complete alternatives with the correct answer, including legacy hint lists', () => {
  const questions = [
    { points: 100, question: 'Eitt?', answer: 'Éin', options: ['to', 'éIN', 'tre', 'fire'] },
    { points: 200, question: 'To?', answer: 'to', options: ['ein', 'tre', 'fire', 'fem'] },
    { points: 300, question: 'Tre?', answer: 'tre', options: ['ein', 'tre', 'TRE ', 'to'] },
    { points: 400, question: 'Fire?', answer: 'fire', hint: 'A. ein\nB. to\nC. tre\nD. fire' },
    { points: 500, question: 'Fem?', answer: 'fem', hint: 'Fasiten har tre bokstavar.' }
  ];
  const final = { question: 'Seks?', answer: 'seks', questionHint: 'A. fem\nB. seks\nC. sju\nD. åtte' };
  const booklet = plain(collect({ categories: [{ name: 'Tal', questions }], final }));
  assert.deepEqual(booklet.groups[0].questions.map(q => q.options), [
    ['to', 'éIN', 'tre', 'fire'], [], [], ['ein', 'to', 'tre', 'fire'], []
  ]);
  assert.deepEqual(booklet.groups[1].questions[0].options, ['fem', 'seks', 'sju', 'åtte']);
});

test('omits untrusted image URLs and has no empty groups or unused finale', () => {
  const booklet = plain(collect({ categories: [{ name: 'Test', questions: [
    { points: 100, image: 'https://example.com/a.png', answer: 'A' },
    { points: 200, image: '../private.jpg', question: 'Tekst', answer: 'B' }
  ] }], final: { hint: 'Berre eit hint', answer: 'C' } }));
  assert.equal(booklet.groups.length, 1);
  assert.equal(booklet.groups[0].questions.length, 1);
  assert.equal(booklet.groups[0].questions[0].image, '');
});

test('writes Snodige nyheiter with a capital S for both legacy spellings', () => {
  for (const name of ['snodige nyheiter', 'snodige nyheter', 'Snodige nyheiter']) {
    const { groups } = collect({ categories: [
      { name, questions: [{ points: 100, question: 'Eit spørsmål?', answer: 'Eit svar' }] }
    ] });
    assert.equal(groups[0].title, 'Snodige nyheiter');
  }
});

test('booklet keeps independent options, hint text and final pre-wager clue', () => {
  const quiz = { categories: [{ name: 'Test', questions: [
    { points: 100, question: 'Kvar?', answer: 'Haram', hint: 'Ein kommune', options: ['Stord','Haram','Hitra','Frøya'] },
    { points: 200, question: 'Kven?', answer: 'Per', hint: 'Svaralternativ:\r\nA) Per\r\nB) Ola\r\nC) Mari\r\nD) Ada' },
    { points: 300, question: 'Kva?', answer: 'sju', hint: 'Det kjem etter seks.' }
  ] }], final: { question: 'Kva kjem sist?', answer: 'Mai', hint: 'Månader', questionHint: 'Før sommaren', options: ['Mai','Juni','Juli','August'] } };
  const booklet = plain(collect(quiz));
  assert.deepEqual(booklet.groups[0].questions.map(q => [q.options.length, q.hint]), [
    [4, 'Ein kommune'], [4, ''], [0, 'Det kjem etter seks.']
  ]);
  const final = booklet.groups[1].questions[0];
  assert.deepEqual([final.options.length, final.preClue, final.hint], [4, 'Månader', 'Før sommaren']);
});
