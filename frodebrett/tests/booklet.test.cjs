const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const engine = vm.createContext({ window: {} });
for (const script of ['state', 'hints', 'images', 'booklet-text', 'booklet']) {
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

test('tekst til Word og utklippstavla skil elevark frå lærarfasit', () => {
  const { paragraphs, plain } = engine.window.FB.BookletText;
  const data = collect({ title: 'Dyr & natur', categories: [{ name: 'Skog', questions: [
    { points: 100, question: 'Kva dyr?', answer: 'Elg', options: ['Rev', 'Elg', 'Ulv', 'Gaupe'], hint: 'Gevir' },
    { points: 200, image, imageAlt: 'Eit spor', answer: 'Bjørn' }
  ] }], final: { question: 'Kva tre?', answer: 'Furu' } });
  const student = plain(paragraphs(data, { choices: false, includeKey: false, hints: true }));
  assert.match(student, /2. \[Bilete: Eit spor\]/);
  assert.match(student, /3. Kva tre/);
  assert.doesNotMatch(student, /Fasit|Elg|Furu|Gevir|Rev/);
  const teacher = plain(paragraphs(data, { choices: true, includeKey: true, hints: true }));
  assert.match(teacher, /A. Rev\nB. Elg/);
  assert.match(teacher, /Fasit\n1. B. Elg\nHint: Gevir\n2. Bjørn\n3. Furu/);
});

test('kollasjen følgjer brettet og vel ulike lokale motiv frå ulike kategoriar', () => {
  engine.Vy.el = () => ({ children: [], append(child) { this.children.push(child); } });
  const paths = ['a', 'b', 'c', 'd'].map(id => 'json/weekly-media/' + id.repeat(24) + '.jpg');
  const board = groups => ({ categories: groups.map(group => ({ questions: group.map(image => ({ image })) })) });
  const sources = groups => engine.window.FB.Images.collage(board(groups)).children.map(img => img.src);
  assert.deepEqual(sources([[paths[0], paths[1]], [paths[2]], [paths[3]]]), [paths[0], paths[2], paths[3]]);
  assert.deepEqual(sources([['https://example.org/img.jpg', paths[1], paths[1]]]), [paths[1]]);
  assert.equal(engine.window.FB.Images.collage(board([[]])), null);
});

test('Word knyter bilete til rett spørsmål og finale utan å endre kopiert tekst', () => {
  const { paragraphs, plain, caption } = engine.window.FB.BookletText;
  const data = collect({
    title: 'Dyr', categories: [{ name: 'Skog', questions: [
      { points: 100, question: 'Kva dyr?', answer: 'Elg', options: ['Rev', 'Elg', 'Ulv', 'Gaupe'] },
      { points: 200, question: 'Kva spor?', answer: 'Rev', image, imageCredit: { author: 'A & B', license: 'CC BY' } }
    ] }],
    final: { image, imageAlt: 'Eit tre', answer: 'Furu' }
  });
  const withPhotos = paragraphs(data, { images: true, choices: true });
  const noPhotos = paragraphs(data, { images: false, choices: true });
  assert.equal(noPhotos.pictures.size, 0);
  assert.equal(plain(withPhotos), plain(noPhotos));
  assert.deepEqual(Array.from(withPhotos.pictures, ([i, q]) => [withPhotos.questions[i], q.number]), [
    ['2. Kva spor?', 2], ['3. [Bilete: Eit tre]', 3]
  ]);
  assert.equal(caption(data.groups[0].questions[1]), 'Foto: A & B · CC BY');
  assert.equal(caption(data.groups[1].questions[0]), '');
});
