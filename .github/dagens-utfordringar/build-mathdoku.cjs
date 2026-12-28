/* Offline build. Published day-to-board mappings must remain stable. */
const fs = require('node:fs');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const context = vm.createContext({ performance });
for (const file of ['js/vyrdepil-util.js', ...['puzzles', 'constraints', 'search', 'logic', 'patterns', 'generate']
  .map(name => 'sudoku/js/' + name + '.js')]) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
}
const { generate, puzzles, constraints, logic } = context.Sudoku;
const levels = [
  ['math4', 'easy'], ['math4', 'medium'], ['math6', 'easy'], ['math6', 'medium'],
  ['math6', 'hard'], ['math6', 'extreme'], ['math6', 'extreme']
];
const excluded = new Set();
const encode = puzzle => [
  puzzle.givens.join(''),
  puzzle.clues.map(clue => [clue.operation, clue.total, ...clue.cells])
];
const bank = levels.map(([variant, level], weekday) => {
  const boards = [];
  for (let seed = 1; boards.length < 8; seed++) {
    const puzzle = generate(variant, level, seed * 503 + weekday * 997, { excluded });
    if (!puzzle) continue;
    const report = logic.analyze(constraints.makeModel(puzzle), puzzle.givens);
    if (weekday === 6 && report.stats.crossCage < 2) continue;
    excluded.add(puzzles.fingerprint(puzzle));
    boards.push(encode(puzzle));
    process.stderr.write(weekday + ' ' + boards.length + '\n');
  }
  return boards;
});
fs.writeFileSync('sudoku/js/math-daily-bank.js', '// Dagsbank v1. Hald rekkjefølgja fast.\nglobalThis.MathDailyBank = ' + JSON.stringify(bank) + ';\n');
