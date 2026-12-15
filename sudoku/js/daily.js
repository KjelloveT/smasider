/* Datoane er norske kalenderdagar. Bankpostane har fast vanskegrad og brett. */
(function (global, Sudoku) {
  'use strict';

  const bank = global.SudokuDailyBank;
  const day = 86400000;
  const dateFormat = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const displayFormat = new Intl.DateTimeFormat('nn-NO', {
    timeZone: 'Europe/Oslo', dateStyle: 'long'
  });
  const first = bank.start;
  const start = Date.parse(first + 'T00:00:00Z');
  const last = new Date(start + (bank.boards.length - 1) * day).toISOString().slice(0, 10);
  const levels = ['easy', 'medium', 'hard'];

  function today(now = new Date()) {
    const parts = Object.fromEntries(dateFormat.formatToParts(now).map(part => [part.type, part.value]));
    return [parts.year, parts.month, parts.day].join('-');
  }

  function label(key) {
    return displayFormat.format(new Date(key + 'T12:00:00Z'));
  }

  function puzzleFor(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || key < first || key > last) return null;
    const date = new Date(key + 'T00:00:00Z');
    if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== key) return null;
    const line = bank.boards[(date - start) / day];
    if (!line) return null;
    return { variant: 'classic', level: levels[Number(line[0])], givens: Array.from(line.slice(1), Number), clues: [] };
  }

  Sudoku.daily = { today, label, puzzleFor, first, last };
})(globalThis, globalThis.Sudoku);
