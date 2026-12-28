/* Reuse the classic bank. Freeze the weekdays' indices and keep the old dated prefix. */
const fs = require('node:fs');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const context = vm.createContext({ performance });
for (const name of ['puzzles', 'constraints', 'search', 'logic', 'daily-bank']) {
  vm.runInContext(fs.readFileSync('sudoku/js/' + name + '.js', 'utf8'), context);
}
const { Sudoku, SudokuDailyBank } = context;
const model = Sudoku.constraints.makeModel({ variant: 'classic' });
const score = stats => 12 * stats.advanced + 3 * stats.hidden + 2 * stats.narrow + stats.waves + stats.empty / 100;
const ranked = SudokuDailyBank.boards.map((line, index) => {
  const result = Sudoku.logic.analyze(model, Array.from(line.slice(1), Number));
  if (result.status !== 'solved') throw new Error('Unexpected logic result for bank row ' + index);
  return { index, score: score(result.stats) };
}).filter(entry => entry.index >= 28).sort((a, b) => a.score - b.score || a.index - b.index);
const counts = Array(7).fill(0);
for (let index = 28; index < SudokuDailyBank.boards.length; index++) {
  const date = new Date(Date.parse(SudokuDailyBank.start) + index * 86400000);
  counts[(date.getUTCDay() + 6) % 7]++;
}
let from = 0;
const bands = counts.map(count => {
  const band = ranked.slice(from, from + count).map(row => row.index);
  from += count;
  return band;
});
fs.writeFileSync('sudoku/js/classic-weekdays.js', '// Bankindeksar for klassisk Sudoku, frå 2026-12-29. Datoar før denne grensa er uendra.\nglobalThis.SudokuClassicWeekdays = ' + JSON.stringify(bands) + ';\n');
