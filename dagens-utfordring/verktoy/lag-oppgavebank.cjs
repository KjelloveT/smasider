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

function duldordBank() {
  const guesses = guessWords.filter(word => dictionary.includes(word));
  const pattern = (guess, answer) => DuldordState.scoreGuess(guess, answer).join(',');
  const bank = [];
  for (const [index, answer] of [...new Set(answers)].entries()) {
    if (!dictionary.includes(answer)) continue;
    const random = Vy.rng(1315 + index * 37);
    for (let attempt = 0; attempt < 40; attempt++) {
      const four = [];
      let matches = dictionary;
      for (const guess of Vy.shuffle(guesses, random)) {
        if (guess === answer) continue;
        const colours = pattern(guess, answer);
        const next = matches.filter(word => pattern(guess, word) === colours);
        if (next.length === matches.length || (four.length < 3 && next.length < 2)) continue;
        if (four.length === 3 && next.length !== 1) continue;
        four.push(guess);
        matches = next;
        if (four.length === 4) break;
      }
      if (four.length === 4) {
        bank.push({ answer, guesses: four });
        break;
      }
    }
    if (bank.length === 35) break;
  }
  assert.equal(bank.length, 35, 'Finn fleire eintydige Duldord.');
  return bank;
}

function anagramBank() {
  const candidates = ('fotball snømann pingvin elefant jordbær epletre fyrlykt padling nordlys fjellur blåbær rypeegg skogtur solbrun regndag snøball buljong marsvin solkrem månebil måneskin nordavind trollmor poteter symjing kylling kikkert motorar padleåre vasshjul trompet turnips solskin glasruta sandkorn bilhjul skiløypa skiglede turområd sleiv? fosse? ransel termos lommekniv vassflaske armbrots kuldegrad skareføre avokado solbær bjørker bjørnen flaggstong bladlus jordrot snøskav spelkort skeiser valsing lågland høgfjell speidar sykkel hjulspor herding bokstav bokmerke bokhylle bokperm eikeskog vasskraft bjørkeskog orkester teiknar spikrar gitaren leirbål leirplass romskip flygare stjernor rakettar romfart fjordarm steinbit sniglar trylle? snøfnugg skipar? morosam teikne? vaffeljarn august? desember oktober februar tidlaus sommar solhatt tannbørste slåball').split(' ');
  const normalized = new Set(ordsmiaWords.map(word => word.toLowerCase()));
  const signature = word => [...word].sort().join('');
  const bySignature = new Map();
  for (const word of normalized) {
    if (word.length < 6 || word.length > 8) continue;
    const key = signature(word);
    bySignature.set(key, (bySignature.get(key) || 0) + 1);
  }
  const bank = candidates.filter(word => normalized.has(word) && bySignature.get(signature(word)) === 1);
  assert.ok(bank.length >= 28, 'Finn fleire eintydige ord til Ordsmia.');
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
    ['AL', 'Albania'], ['NG', 'Nigeria'], ['KE', 'Kenya'], ['GH', 'Ghana'], ['BW', 'Botswana']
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

const bank = {
  app: 'dagens-utfordring', version: 1,
  duldord: duldordBank(), anagrams: anagramBank(), sudoku: sudokuBank(),
  flags: flagBank(), english, quiz: quizBank()
};
writeFileSync(join(out, 'oppgavebank.json'), JSON.stringify(bank, null, 2) + '\n');
