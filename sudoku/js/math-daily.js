/* Faste brett, med spegling og rotasjon etter åtte veker. */
(function (Sudoku, daily, calendar) {
  'use strict';
  const levels = ['easy', 'medium', 'easy', 'medium', 'hard', 'extreme', 'extreme'];

  function puzzleFor(date) {
    if (!daily.valid(date) || date < daily.start) return null;
    const position = calendar.ordinal(date) - calendar.ordinal(daily.start);
    const weekday = daily.info(date).level;
    const week = Math.floor(position / 7);
    const size = weekday < 2 ? 4 : 6;
    const bank = MathDailyBank[weekday];
    const [digits, cages] = bank[week % bank.length];
    const turn = Math.floor(week / bank.length) % 8;
    function transform(cell) {
      let row = Math.floor(cell / size), col = cell % size;
      if (turn & 1) row = size - row - 1;
      if (turn & 2) col = size - col - 1;
      if (turn & 4) [row, col] = [col, row];
      return row * size + col;
    }
    const givens = Array(digits.length);
    Array.from(digits, Number).forEach((value, cell) => { givens[transform(cell)] = value; });
    const clues = cages.map(([operation, total, ...cells]) => ({
      type: 'cage', operation, total, cells: cells.map(transform).sort((a, b) => a - b)
    }));
    return { variant: 'math' + size, level: levels[weekday], givens, clues, longSubtraction: true };
  }

  Sudoku.mathDaily = { puzzleFor };
})(globalThis.Sudoku, DagensSamling, DagensCalendar);
