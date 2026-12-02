/* Køyr med ønskt samla tal på dagar, t.d. node sudoku/verktoy/gen-dagsoppgaver.cjs 800.
   Verktøyet legg berre til datoar etter dei som står i banken frå før. */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
require('../../js/vyrdepil-util.js');
for (const file of ['puzzles', 'constraints', 'search', 'logic', 'patterns', 'generate']) require('../js/' + file + '.js');

const target = path.resolve(__dirname, '../js/daily-bank.js');
const total = Number(process.argv[2] || 550);
if (!Number.isSafeInteger(total) || total < 1) throw new Error('Oppgje eit samla tal på minst ein dag.');
if (fs.existsSync(target)) require(target);
const bank = globalThis.SudokuDailyBank || { start: '2026-12-01', boards: [] };
const seen = new Set(bank.boards.map(line => line.slice(1)));
const rotation = ['easy', 'medium', 'easy', 'medium', 'hard', 'medium', 'hard'];
const levels = ['easy', 'medium', 'hard'];

for (let index = bank.boards.length; index < total; index++) {
  const level = rotation[index % rotation.length];
  for (let attempt = 0; ; attempt++) {
    const puzzle = Sudoku.generate('classic', level, (index + 7919) * 137 + attempt);
    const line = puzzle?.givens.join('');
    if (!line || seen.has(line)) continue;
    seen.add(line);
    bank.boards.push(levels.indexOf(level) + line);
    break;
  }
}

const rows = bank.boards.map(line => '    ' + JSON.stringify(line)).join(',\n');
fs.writeFileSync(target, '/* Første dato og førehandskontrollerte brett. Sjå verktoy/gen-dagsoppgaver.cjs. */\n'
  + 'globalThis.SudokuDailyBank = {\n  start: ' + JSON.stringify(bank.start) + ',\n  boards: [\n'
  + rows + '\n  ]\n};\n');
console.log(bank.boards.length + ' oppgåver frå ' + bank.start + '.');
