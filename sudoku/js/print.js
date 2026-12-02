/* Førehandsvising og A4 med heile brett, illustrerte reglar og valfri fasit. */
(function (global, Sudoku) {
  'use strict';

  const { el } = global.Vy;
  const { label, levels, variants } = Sudoku.puzzles;

  function board(entry, solved) {
    const { number, puzzle } = entry;
    const large = puzzle.variant === 'samurai' || puzzle.variant === 'hexa';
    const name = number + '. ' + label(puzzle) + ' · ' + levels[puzzle.level];
    const figure = el('figure', 'sdk-sheet-puzzle' + (large ? ' sdk-sheet-puzzle--large' : ''));
    const canvas = el('canvas');
    canvas.setAttribute('aria-label', (solved ? 'Fasit for ' : 'Brett for ') + name);
    canvas.setAttribute('role', 'img');
    Sudoku.draw.paint(canvas, puzzle, { values: solved ? puzzle.solution : puzzle.givens, showSolution: solved, unit: 56 });
    figure.append(el('figcaption', '', name), canvas);
    return figure;
  }

  function sheets(entries, rules, answerKey) {
    const result = [];
    const introduced = new Set();
    let page = null;
    let remaining = 0;

    function newPage(title, className = '') {
      page = el('article', 'sdk-a4 ' + className);
      page.append(el('h2', '', title));
      result.push(page);
      remaining = 2;
    }

    function add(entry, solved, title) {
      const large = ['samurai', 'hexa'].includes(entry.puzzle.variant);
      const cost = large ? 2 : 1;
      if (cost > remaining) newPage(title);
      page.append(board(entry, solved));
      remaining -= cost;
    }

    for (const entry of entries) {
      const family = variants[entry.puzzle.variant].family;
      if (rules.has(family) && !introduced.has(family)) {
        const large = ['samurai', 'hexa'].includes(entry.puzzle.variant);
        newPage(large ? 'Reglar' : 'Sudokuhefte', large ? 'sdk-a4--rules' : 'sdk-a4--with-rule');
        page.append(Sudoku.guides.printCard(entry.puzzle.variant));
        introduced.add(family);
        remaining = large ? 0 : 1;
      }
      add(entry, false, 'Sudokuhefte');
    }
    if (answerKey) {
      remaining = 0;
      for (const entry of entries) add(entry, true, 'Fasit');
    }
    result.forEach((sheet, index) => sheet.append(el('p', 'sdk-page-number', String(index + 1))));
    return result;
  }

  Sudoku.print = { sheets };
})(globalThis, globalThis.Sudoku);
