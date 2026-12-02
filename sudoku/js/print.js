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
    const drawing = Sudoku.draw.render(puzzle, { values: solved ? puzzle.solution : puzzle.givens,
      showSolution: solved, forPrint: true, caption: (solved ? 'Fasit for ' : 'Brett for ') + name });
    figure.append(el('figcaption', '', name), drawing);
    return figure;
  }

  function includeBasics(entries, rules) {
    return entries.some(({ puzzle }) => {
      const family = variants[puzzle.variant].family;
      return family !== 'math' && rules.has(family);
    });
  }

  function sheets(entries, rules, answerKey) {
    const result = [];
    const introduced = new Set();
    const familyVariants = new Map();
    for (const { puzzle } of entries) {
      const { family } = variants[puzzle.variant];
      if (!familyVariants.has(family)) familyVariants.set(family, new Set());
      familyVariants.get(family).add(puzzle.variant);
    }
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

    if (includeBasics(entries, rules)) {
      newPage('Slik løyser du sudoku', 'sdk-a4--instruction sdk-a4--basics');
      page.append(Sudoku.printGuides.basics());
      introduced.add('classic');
      remaining = 0;
    }
    for (const entry of entries) {
      const family = variants[entry.puzzle.variant].family;
      if (rules.has(family) && !introduced.has(family)) {
        const ids = [...familyVariants.get(family)];
        if (family === 'math') {
          newPage('Slik løyser du ' + (ids.length === 1 ? label({ variant: ids[0] }) : 'Mathdoku'), 'sdk-a4--instruction sdk-a4--math');
          page.append(Sudoku.printGuides.math(ids));
          remaining = 0;
        } else {
          const large = ['samurai', 'hexa'].includes(entry.puzzle.variant);
          newPage(large ? 'Variantreglar' : 'Sudokuhefte', large ? 'sdk-a4--instruction' : 'sdk-a4--with-rule');
          page.append(Sudoku.printGuides.variant(ids));
          remaining = large ? 0 : 1;
        }
        introduced.add(family);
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

  Sudoku.print = { sheets, includeBasics };
})(globalThis, globalThis.Sudoku);
