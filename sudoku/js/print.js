/* Førehandsvising og A4 med heile brett, illustrerte reglar og valfri fasit. */
(function (global, Sudoku) {
  'use strict';

  const { el } = global.Vy;
  const { label, levelLabel, variants } = Sudoku.puzzles;

  const info = puzzle => variants[puzzle.variant] || Sudoku.cappy.variants[puzzle.variant];
  const fullPage = puzzle => !!puzzle.code || puzzle.variant === 'samurai' || puzzle.variant === 'hexa';

  function board(entry, solved, largeCageLabels) {
    const { number, puzzle } = entry;
    const large = fullPage(puzzle);
    const name = number + '. ' + (puzzle.code ? Sudoku.cappy.describe(puzzle) : label(puzzle) + ' · ' + levelLabel(puzzle));
    const figure = el('figure', 'sdk-sheet-puzzle' + (large ? ' sdk-sheet-puzzle--large' : ''));
    if (puzzle.code) {
      const link = el('a', '', Sudoku.cappy.address(puzzle.code));
      link.href = Sudoku.cappy.link(puzzle.code);
      figure.append(el('figcaption', '', name), Sudoku.cappy.render(puzzle, solved), link);
      return figure;
    }
    const drawing = Sudoku.draw.render(puzzle, { values: solved ? puzzle.solution : puzzle.givens,
      showSolution: solved, forPrint: true, largeCageLabels,
      caption: (solved ? 'Fasit for ' : 'Brett for ') + name });
    figure.append(el('figcaption', '', name), drawing);
    return figure;
  }

  function includeBasics(entries, rules) {
    return entries.some(({ puzzle }) => {
      const family = info(puzzle).family;
      return !puzzle.code && family !== 'math' && rules.has(family);
    });
  }

  function instructionsFor(entries, rules) {
    const familyVariants = new Map();
    for (const { puzzle } of entries) {
      const { family } = info(puzzle);
      if (family === 'classic' || !rules.has(family)) continue;
      if (!familyVariants.has(family)) familyVariants.set(family, new Set());
      familyVariants.get(family).add(puzzle.variant);
    }
    const byFamily = new Map([...familyVariants].map(([family, ids]) => [
      family, family.startsWith('cappy-') ? Sudoku.cappy.guide(family) : family === 'math'
        ? Sudoku.printGuides.math([...ids], {
          hidden: entries.some(({ puzzle }) => ids.has(puzzle.variant) && puzzle.hideOperation),
          shown: entries.some(({ puzzle }) => ids.has(puzzle.variant) && !puzzle.hideOperation),
          longSubtraction: entries.some(({ puzzle }) => ids.has(puzzle.variant) && puzzle.longSubtraction)
        })
        : Sudoku.printGuides.variant([...ids])
    ]));
    return { basics: includeBasics(entries, rules) ? Sudoku.printGuides.basics() : null, byFamily };
  }

  function sheets(entries, rules, answerKey, perPage = 2) {
    const columns = perPage >= 7 ? 3 : perPage >= 3 ? 2 : 1;
    const rows = Math.ceil(perPage / columns);
    const result = [];
    const introduced = new Set();
    const instructions = instructionsFor(entries, rules);
    let page = null;
    let remaining = 0;
    let boardList;

    function newPage(title, className = '') {
      page = el('article', 'sdk-a4 ' + className);
      page.append(el('h2', '', title));
      result.push(page);
      boardList = page;
      remaining = 0;
    }

    function add(entry, solved, title) {
      const large = fullPage(entry.puzzle);
      if (large || !remaining) {
        newPage(title);
        if (!large) {
          remaining = perPage;
          if (perPage !== 2) {
            boardList = el('div', 'sdk-sheet-grid');
            boardList.dataset.rows = rows;
            boardList.style.setProperty('--columns', columns);
            page.append(boardList);
          }
        }
      }
      boardList.append(board(entry, solved, rows === 3));
      if (!large) remaining--;
    }

    function addGuide(family, guide, separate) {
      const math = family === 'math';
      newPage(math ? guide.title : separate ? 'Variantreglar' : 'Sudokuhefte',
        math ? 'sdk-a4--instruction sdk-a4--math' : separate ? 'sdk-a4--instruction' : 'sdk-a4--with-rule');
      page.append(Sudoku.printGuides.render(guide));
      if (!separate) remaining = 1;
    }

    if (instructions.basics) {
      newPage(instructions.basics.title, 'sdk-a4--instruction sdk-a4--basics');
      page.append(Sudoku.printGuides.render(instructions.basics));
    }
    if (perPage !== 2) {
      for (const [family, guide] of instructions.byFamily) addGuide(family, guide, true);
    }
    for (const entry of entries) {
      const family = info(entry.puzzle).family;
      const guide = instructions.byFamily.get(family);
      if (perPage === 2 && guide && !introduced.has(family)) {
        addGuide(family, guide, family === 'math' || fullPage(entry.puzzle));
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
