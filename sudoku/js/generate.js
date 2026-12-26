/* Fjern opplysningar i stokka rekkjefølgje. Bruk den logiske løysaren til
   vanskegrad og eit uavhengig søk for å stadfeste eintydigheit. */
(function (global, Sudoku) {
  'use strict';

  const { shuffle, rng } = global.Vy;
  const { makeLayout, fingerprint } = Sudoku.puzzles;
  const { makeModel } = Sudoku.constraints;
  const { regularSolution, samuraiSolution, jigsawRegions, buildClues, ambiguity } = Sudoku.patterns;
  const { analyze, difficulty } = Sudoku.logic;
  const { solve } = Sudoku.search;

  function buildSolution(layout, random) {
    const { id, boxWidth } = layout.variant;
    if (id === 'samurai') return samuraiSolution(layout, random);
    if (id === 'hexa') return regularSolution(layout.variant, random);
    if (id === 'knight' && random() < 0.65) return regularSolution(layout.variant, random, true);
    const rules = makeModel({ variant: id === 'jigsaw' ? 'classic' : id });
    const empty = Array(layout.active.length).fill(0);
    const found = solve(rules, empty, { limit: 1, nodeLimit: 1200, timeLimit: 150, random });
    if (found.solution) return found.solution;
    if (boxWidth && id !== 'diagonal') return regularSolution(layout.variant, random, id === 'knight' || id === 'king');
    return null;
  }

  function removeGivens(model, solution, level, random, excluded, puzzle) {
    const board = [...solution];
    const witness = ambiguity(model, solution, random);
    if (model.variant.id === 'samurai' && !witness.length) return null;
    if (model.constraints.length && !witness.length) return null;
    for (const cell of witness) board[cell] = 0;
    if (witness.length && analyze(model, board).status !== 'solved') return null;
    const order = shuffle(model.cells.filter(cell => !witness.includes(cell)), random);
    const fraction = { easy: 0.24, medium: 0.34, hard: 0.42, extreme: 0.58 }[level] + random() * 0.065;
    const minimum = Math.ceil(model.cells.length * fraction);
    let hasTarget = null;
    let beyondTarget = 0;
    for (const cell of order) {
      board[cell] = 0;
      const report = analyze(model, board);
      if (report.status !== 'solved') {
        board[cell] = solution[cell];
        continue;
      }
      if (report.stats.empty < minimum) continue;
      const rated = difficulty(report.stats, model.variant);
      if (rated === level) {
        const candidate = { ...puzzle, givens: [...board], solution };
        if (!excluded.has(fingerprint(candidate))) {
          hasTarget = candidate;
          // Korte variasjon i kor mange ledige ruter som blir med på nivået.
          if (random() < (level === 'hard' ? 0.17 : 0.38)) break;
        }
      } else if (hasTarget && ++beyondTarget === 3) break;
    }
    if (!hasTarget) return null;
    const checked = solve(model, hasTarget.givens);
    return !checked.aborted && checked.count === 1 ? hasTarget : null;
  }

  function hasAmbiguousLargeCage(model) {
    return model.constraints.some(({ cells, tuples }) => {
      const length = cells.length;
      if (length < 4 || !tuples.length) return false;
      const first = tuples.slice(0, length).sort().join();
      for (let offset = length; offset < tuples.length; offset += length) {
        if (tuples.slice(offset, offset + length).sort().join() !== first) return true;
      }
      return false;
    });
  }

  function fromCages(model, puzzle, solution, excluded) {
    const givens = solution.map(() => 0);
    const report = analyze(model, givens);
    if (report.status !== 'solved' || difficulty(report.stats, model.variant) !== puzzle.level) return null;
    const candidate = { ...puzzle, givens, solution };
    if (excluded.has(fingerprint(candidate))) return null;
    const checked = solve(model, givens);
    return !checked.aborted && checked.count === 1 ? candidate : null;
  }

  function generate(id, level, seed, options = {}) {
    if (!Sudoku.puzzles.levelsFor(id).includes(level)) return null;
    const math = Sudoku.puzzles.variants[id].family === 'math';
    const extremeMath = level === 'extreme' && math;
    // Sjeldne brett treng fleire forsøk. Arbeidstråden brukar eigne,
    // korte bolkar slik at ein kan stanse produksjonen av eit hefte.
    let attemptLimit = id === 'math4' ? 72 : 20;
    if (extremeMath) attemptLimit = { math4: 3500, math6: 1000, math9: 180 }[id];
    else if (level === 'extreme') attemptLimit = id === 'classic' ? 240 : 60;
    const { attempts = attemptLimit, excluded = new Set() } = options;
    const hideOperation = math && options.hideOperation === true;
    const random = rng(seed);
    const layout = makeLayout(id);
    for (let attempt = 0; attempt < attempts; attempt++) {
      const solution = buildSolution(layout, random);
      if (!solution) continue;
      const regions = id === 'jigsaw' ? jigsawRegions(solution, random) : null;
      if (id === 'jigsaw' && !regions) continue;
      const generated = buildClues(layout, solution, random, level);
      if (math && !generated.some(clue => clue.cells.length >= 3 && clue.operation === '-')) continue;
      if (extremeMath && !generated.some(clue => clue.cells.length >= 4)) continue;
      const clues = hideOperation ? generated.map(({ type, cells, total }) => ({ type, cells, total })) : generated;
      if ((id === 'arrow' || id === 'thermo') && clues.length < 3) continue;
      if (id === 'kropki' && new Set(clues.map(dot => dot.color)).size !== 2) continue;
      const puzzle = { variant: id, level, clues, ...(regions && { regions }),
        ...(math && { longSubtraction: true }), ...(hideOperation && { hideOperation }) };
      const model = makeModel(puzzle);
      if (extremeMath) {
        if (!hasAmbiguousLargeCage(model)) continue;
        const result = fromCages(model, puzzle, solution, excluded);
        if (result) return result;
        continue;
      }
      if (level === 'hard' && (id === 'killer' || model.variant.family === 'math')) {
        const cagesOnly = fromCages(model, puzzle, solution, excluded);
        if (cagesOnly) return cagesOnly;
      }
      const result = removeGivens(model, solution, level, random, excluded, puzzle);
      if (result) return result;
    }
    return null;
  }

  Sudoku.generate = generate;
})(globalThis, globalThis.Sudoku);
