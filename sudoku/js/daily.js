/* Datoane er norske kalenderdagar. Bankpostane har fast vanskegrad og brett. */
(function (global, Sudoku) {
  'use strict';

  const bank = global.SudokuDailyBank;
  const day = 86400000;
  const first = bank.start;
  const start = Date.parse(first + 'T00:00:00Z');
  const last = new Date(start + (bank.boards.length - 1) * day).toISOString().slice(0, 10);
  const levels = ['easy', 'medium', 'hard'];
  const versionStart = '2026-12-29';
  const weekStart = Date.parse('2026-12-28T00:00:00Z');

  function today(now = new Date()) {
    return DagensCalendar.dateAt(now.getTime());
  }

  function label(key) {
    return DagensCalendar.label(key);
  }

  function puzzleFor(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || key < first) return null;
    const date = new Date(key + 'T00:00:00Z');
    if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== key) return null;
    const index = (date - start) / day;
    const weekday = (date.getUTCDay() + 6) % 7;
    let line = bank.boards[index];
    if (key >= versionStart) {
      const band = global.SudokuClassicWeekdays[weekday];
      const week = Math.floor((date - weekStart) / (7 * day)) - Number(weekday === 0);
      line = bank.boards[band[week % band.length]];
    }
    if (!line) return null;
    return { variant: 'classic', level: levels[Number(line[0])], givens: Array.from(line.slice(1), Number), clues: [] };
  }

  Sudoku.daily = { today, label, puzzleFor, first, last };
})(globalThis, globalThis.Sudoku);
