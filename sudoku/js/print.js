/* Førehandsvising og A4 med heile brett, illustrerte reglar og valfri fasit. */
(function (global, Sudoku) {
  'use strict';

  const { el } = global.Vy;
  const { label, levelLabel, variants } = Sudoku.puzzles;

  function board(entry, solved) {
    const { number, puzzle } = entry;
    const large = puzzle.variant === 'samurai' || puzzle.variant === 'hexa';
    const name = number + '. ' + label(puzzle) + ' · ' + levelLabel(puzzle);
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

  function instructionsFor(entries, rules) {
    const familyVariants = new Map();
    for (const { puzzle } of entries) {
      const { family } = variants[puzzle.variant];
      if (family === 'classic' || !rules.has(family)) continue;
      if (!familyVariants.has(family)) familyVariants.set(family, new Set());
      familyVariants.get(family).add(puzzle.variant);
    }
    const byFamily = new Map([...familyVariants].map(([family, ids]) => [
      family, family === 'math'
        ? Sudoku.printGuides.math([...ids], {
          hidden: entries.some(({ puzzle }) => ids.has(puzzle.variant) && puzzle.hideOperation),
          shown: entries.some(({ puzzle }) => ids.has(puzzle.variant) && !puzzle.hideOperation)
        })
        : Sudoku.printGuides.variant([...ids])
    ]));
    return { basics: includeBasics(entries, rules) ? Sudoku.printGuides.basics() : null, byFamily };
  }

  function sheets(entries, rules, answerKey) {
    const result = [];
    const introduced = new Set();
    const instructions = instructionsFor(entries, rules);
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

    if (instructions.basics) {
      newPage(instructions.basics.title, 'sdk-a4--instruction sdk-a4--basics');
      page.append(Sudoku.printGuides.render(instructions.basics));
      remaining = 0;
    }
    for (const entry of entries) {
      const family = variants[entry.puzzle.variant].family;
      const guide = instructions.byFamily.get(family);
      if (guide && !introduced.has(family)) {
        const math = family === 'math';
        const separate = math || family === 'samurai' || family === 'hexa';
        newPage(math ? guide.title : separate ? 'Variantreglar' : 'Sudokuhefte',
          math ? 'sdk-a4--instruction sdk-a4--math' : separate ? 'sdk-a4--instruction' : 'sdk-a4--with-rule');
        page.append(Sudoku.printGuides.render(guide));
        remaining = separate ? 0 : 1;
        introduced.add(family);
      }
      add(entry, false, 'Sudokuhefte');
    }
    if (answerKey) {
      remaining = 0;
      for (const entry of entries) add(entry, true, 'Fasit');
    }
    result.forEach((sheet, index) => sheet.append(Sudoku.exportCredit.pageFooter(index + 1)));
    return result;
  }

  Sudoku.print = { sheets, includeBasics, instructionsFor };
})(globalThis, globalThis.Sudoku);
