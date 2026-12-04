'use strict';

const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');

global.window = global;
require('../../js/vyrdepil-util.js');
require('../../duldord/js/state.js');
for (const file of ['puzzles', 'constraints', 'search', 'logic', 'patterns', 'generate']) {
  require('../../sudoku/js/' + file + '.js');
}

const dictionary = require('../../duldord/data/gjettbare.json').ord;
const ordsmiaWords = require('../../ordsmia/norsk_ordliste.json').ord;
const countries = new Map(require('../../vidfaren/data/countries.json').countries.map(country => [country.iso2, country]));
const out = join(__dirname, '../data');

const answers = ('blome brett drake drikk drope farge feber ferje fiske flake flaum flint fluge frost fugle gjere glans grein grine grøft halte halde halde henge heste hjarte hjelp hytte jakke kaste kjole klage knute korga krone kvern lampe lande lomme lukke lyfte matte mjuke mørke notat omveg piske plask plage plikt pose? prakt rakne ringe roleg sanke sekke skape skare skinn skjørt skule sleng smake smile spele stige stokk storm stram tanke teppe tiger trapp trave trega trive trone trøye tru? tulip tur? tvers ugler varde vaske velte verse vills vinge ønske').split(' ');
const guessWords = ('stein runde gamle høgde plass brann mjølk sumar grise bruka fylle skift kloss frukt verdi hobby kross snøre snøgt vante bilet handa mjuke grynt riste klokt glimt tufta fjord snart glade klage draum gløtt frost kvite varme brett malte kiste brunt strid tynga fulla glise blyet ordet kleda borna stiar tilja kritt torsk styrt månen målar flokk tusen krans blaut tunge våren roleg romma eplet tavla potet tenne båten').split(' ');
const guessPool = guessWords.filter(word => dictionary.includes(word));

function duldordClues(answer, seed, maxGreen) {
  if (!dictionary.includes(answer)) return null;
  const random = Vy.rng(seed);
  const patterns = new Map(guessPool.filter(guess => guess !== answer).map(guess => {
    const marks = DuldordState.scoreGuess(guess, answer);
    return [guess, { key: marks.join(','), green: marks.flatMap((mark, index) => mark === 'correct' ? [index] : []) }];
  }));
  const firstRows = new Map();
  for (let attempt = 0; attempt < 72; attempt++) {
    const rows = [];
    let matches = dictionary;
    let greens = new Set();
    for (const guess of Vy.shuffle([...patterns.keys()], random)) {
      const { key, green } = patterns.get(guess);
      const marked = new Set([...greens, ...green]);
      if (marked.size > maxGreen) continue;
      const next = (rows.length === 0 && firstRows.has(guess)) ? firstRows.get(guess)
        : matches.filter(word => DuldordState.scoreGuess(guess, word).join(',') === key);
      if (!rows.length) firstRows.set(guess, next);
      if (next.length === matches.length || (rows.length < 3 && next.length < 2)) continue;
      if (rows.length === 3 && next.length !== 1) continue;
      rows.push(guess);
      greens = marked;
      matches = next;
      if (rows.length === 4) return { answer, guesses: rows };
    }
  }
  return null;
}

function duldordBank() {
  const bank = [];
  for (const [index, answer] of [...new Set(answers)].entries()) {
    const puzzle = duldordClues(answer, 1315 + index * 37, 2);
    if (puzzle) bank.push(puzzle);
    if (bank.length === 35) break;
  }
  assert.equal(bank.length, 35, 'Finn fleire eintydige Duldord.');
  return bank;
}

function anagramBank() {
  const short = ('blome brett dokke ferje frukt grøft hamna hjelp hytte klage kloss kvern lomme ' +
    'mjølk mjuke notat omveg skinn spade stokk storm svolt trapp varmt').split(' ');
  const candidates = ('fotball snømann pingvin elefant jordbær epletre fyrlykt padling nordlys fjellur blåbær rypeegg skogtur solbrun regndag snøball buljong marsvin solkrem månebil måneskin nordavind trollmor poteter symjing kylling kikkert motorar padleåre vasshjul trompet turnips solskin glasruta sandkorn bilhjul skiløypa skiglede turområd sleiv? fosse? ransel termos lommekniv vassflaske armbrots kuldegrad skareføre avokado solbær bjørker bjørnen flaggstong bladlus jordrot snøskav spelkort skeiser valsing lågland høgfjell speidar sykkel hjulspor herding bokstav bokmerke bokhylle bokperm eikeskog vasskraft bjørkeskog orkester teiknar spikrar gitaren leirbål leirplass romskip flygare stjernor rakettar romfart fjordarm steinbit sniglar trylle? snøfnugg skipar? morosam teikne? vaffeljarn august? desember oktober februar tidlaus sommar solhatt tannbørste slåball').split(' ');
  const normalized = new Set(ordsmiaWords.map(word => word.toLowerCase()));
  const signature = word => [...word].sort().join('');
  const bySignature = new Map();
  for (const word of normalized) {
    if (word.length !== 5 && word.length !== 7) continue;
    const key = signature(word);
    bySignature.set(key, (bySignature.get(key) || 0) + 1);
  }
  const bank = [...short, ...candidates].filter(word => normalized.has(word) && bySignature.get(signature(word)) === 1);
  for (const length of [5, 7]) {
    assert.ok(bank.filter(word => word.length === length).length >= 24, 'Finn fleire eintydige ord med ' + length + ' bokstavar til Ordsmia.');
  }
  return bank;
}

function sudokuBank() {
  const seen = new Set();
  const bank = [];
  for (let seed = 304; bank.length < 28 && seed < 400; seed++) {
    const puzzle = Sudoku.generate('math4', 'medium', seed, { excluded: seen });
    if (!puzzle) continue;
    seen.add(Sudoku.puzzles.fingerprint(puzzle));
    bank.push(puzzle);
  }
  assert.equal(bank.length, 28);
  return bank;
}

function flagBank() {
  const flags = ['europa', 'land-i-verda', 'asia', 'afrika'].flatMap(name =>
    require('../../frodebrett/json/themes/' + name + '.json').quiz.categories.find(category => category.name === 'Flagg').questions);
  const selected = [
    ['NO', 'Noreg'], ['JP', 'Japan'], ['GR', 'Hellas'], ['BR', 'Brasil'], ['IN', 'India'],
    ['SE', 'Sverige'], ['ZA', 'Sør-Afrika'], ['CN', 'Kina'], ['DE', 'Tyskland'], ['CA', 'Canada'],
    ['EG', 'Egypt'], ['VN', 'Vietnam'], ['HR', 'Kroatia'], ['KR', 'Sør-Korea'], ['MA', 'Marokko'],
    ['AL', 'Albania'], ['NG', 'Nigeria'], ['KE', 'Kenya'], ['GH', 'Ghana'], ['BW', 'Botswana'], ['NP', 'Nepal']
  ];
  mkdirSync(join(out, 'flagg'), { recursive: true });
  return selected.map(([code, name]) => {
    const country = countries.get(code);
    const flag = flags.find(item => item.answer === name);
    assert.ok(country?.flag && flag?.image && flag.imageCredit.license === 'Public domain', name);
    const [, type, encoded] = flag.image.match(/^data:image\/(webp|png);base64,(.+)$/);
    const file = 'flagg/' + country.iso2.toLowerCase() + '.' + type;
    writeFileSync(join(out, file), Buffer.from(encoded, 'base64'));
    return { name, image: 'data/' + file, alt: flag.imageAlt, credit: flag.imageCredit };
  });
}

function quizBank() {
  const plan = [
    [6, 'naturfag'], [7, 'samfunnsfag'], [8, 'musikk'], [6, 'kunst_og_handverk'],
    [7, 'mat_og_helse'], [8, 'naturfag'], [6, 'norsk'], [7, 'krle'],
    [8, 'samfunnsfag'], [6, 'matematikk'], [7, 'naturfag'], [8, 'norsk'],
    [6, 'musikk'], [7, 'kunst_og_handverk'], [8, 'matematikk']
  ];
  return [0, 1, 2].flatMap((slot, pass) => plan.map(([grade, subject], index) => {
    const book = require('../../frodebrett/json/standard/' + grade + '.json').quizzes;
    const quiz = book.find(item => item.subject === subject) || book.find(item => item.subject === 'naturfag');
    const group = quiz.categories[(index + pass) % quiz.categories.length];
    const [question, answer, { options }] = group.questions[slot];
    assert.ok(options?.length === 4 && new Set(options).size === 4 && options.includes(answer), question);
    return { question, answer, options };
  }));
}

const english = [
  ['sommarfugl', 'butterfly'], ['bibliotek', 'library'], ['trekant', 'triangle'], ['snøfnugg', 'snowflake'],
  ['ekorn', 'squirrel'], ['skulder', 'shoulder'], ['ryggsekk', 'backpack'], ['jordbær', 'strawberry'],
  ['paraply', 'umbrella'], ['vassmelon', 'watermelon'], ['augnestikkar', 'dragonfly'], ['tastatur', 'keyboard'],
  ['kval', 'whale'], ['eple', 'apple'], ['målestokk til å måle lengd med', 'ruler'], ['saks', 'scissors'],
  ['spegel', 'mirror'], ['isbre', 'glacier'], ['pass (reisedokument)', 'passport'], ['regnboge', 'rainbow'],
  ['frosk', 'frog'], ['igelkott', 'hedgehog'], ['blåbær', 'blueberry'], ['gulrot', 'carrot'],
  ['kokosnøtt', 'coconut'], ['potet', 'potato'], ['løve', 'lion'], ['elv', 'river'],
  ['teikneblyant', 'pencil'], ['auge', 'eye'], ['tannbørste', 'toothbrush'], ['sjøstjerne', 'starfish'],
  ['tannkrem', 'toothpaste'], ['torden', 'thunder'], ['kompass', 'compass']
];

function examples(sudoku, flag) {
  const duldord = duldordClues('banan', 420, 3);
  assert.ok(duldord);
  const math = Sudoku.generate('math4', 'medium', 812, { excluded: new Set(sudoku.map(Sudoku.puzzles.fingerprint)) });
  assert.ok(math);
  const emptyCells = math.givens.flatMap((number, index) => number ? [] : [index]).slice(0, 2);
  math.givens = math.solution.map((number, index) => emptyCells.includes(index) ? 0 : number);
  const board = [
    ['🍓', 'jordbær'], ['🐝', 'bie'], ['🐟', 'fisk'],
    ['🌙', 'måne'], ['🍐', 'pære'], ['🥁', 'tromme'],
    ['🍂', 'lauv'], ['🐿️', 'ekorn'], ['🍞', 'brød']
  ];
  return {
    tidvis: { time: { h: 15, m: 15 }, options: ['03:15', '15:15', '15:30', '16:15'], answer: '15:15' },
    ordaklok: { prompt: 'stol', answer: 'chair' },
    duldord,
    ordsmia: { letters: [...'pylapar'], answer: 'paraply' },
    sudoku: math,
    talsmia: { form: ['(', null, '+', null, ')', '×', null], target: 12, tiles: [4, 2, 5, 1, 6], used: [1, 5, 2] },
    vidfaren: { ...flag, answer: flag.name, options: ['Noreg', 'Japan', 'Nepal', 'India'] },
    frodebrett: { question: 'Kva heiter den raude planeten?', answer: 'Mars', options: ['Venus', 'Mars', 'Jupiter', 'Jorda'] },
    kims: { board, hidden: [1, 4, 8], tiles: [board[4], ['🪵', 'ved'], board[8], ['🧺', 'korg'], board[1], ['🌷', 'tulipan']] }
  };
}

const flags = flagBank();
const sudoku = sudokuBank();
const bank = {
  app: 'dagens-utfordring', version: 1,
  duldord: duldordBank(), anagrams: anagramBank(), sudoku,
  flags: flags.slice(0, -1), english, quiz: quizBank(), examples: examples(sudoku, flags.at(-1))
};
writeFileSync(join(out, 'oppgavebank.json'), JSON.stringify(bank, null, 2) + '\n');
