/* Bygg gyldige løysingsbrett og spor frå dei. */
(function (global, Sudoku) {
  'use strict';

  const { shuffle } = global.Vy;
  const { makeLayout } = Sudoku.puzzles;
  const { cageTotal, domainsFor, bit } = Sudoku.constraints;

  function randomItem(items, random) {
    return items[Math.floor(random() * items.length)];
  }

  function regularSolution(variant, random, preserveMoves = false) {
    const { size, boxWidth, boxHeight } = variant;
    const sequence = Array.from({ length: size }, (_, index) => index);
    const digits = shuffle(sequence.map(index => index + 1), random);
    function arrange(blockSize) {
      if (preserveMoves) return random() < 0.5 ? sequence : [...sequence].reverse();
      return shuffle(sequence.slice(0, size / blockSize), random).flatMap(block =>
        shuffle(sequence.slice(0, blockSize), random).map(index => block * blockSize + index));
    }
    const rows = arrange(boxHeight);
    const columns = arrange(boxWidth);
    const board = rows.flatMap(row => columns.map(column =>
      digits[(row * boxWidth + Math.floor(row / boxHeight) + column) % size]));
    return boxWidth === boxHeight && random() < 0.5
      ? sequence.flatMap(row => sequence.map(column => board[column * size + row])) : board;
  }

  function samuraiSolution(layout, random) {
    const solution = Array(layout.active.length).fill(0);
    const model = Sudoku.constraints.makeModel({ variant: 'classic' });
    const empty = Array(81).fill(0);
    for (const board of [layout.boards[2], ...layout.boards.filter((_, index) => index !== 2)]) {
      const digits = Sudoku.search.solve(model, empty, { limit: 1, nodeLimit: 360, random }).solution
        || regularSolution(layout.variant, random);
      const cells = digits.map((_, index) =>
        (board.y + Math.floor(index / 9)) * layout.width + board.x + index % 9);
      const renumber = new Map();
      cells.forEach((cell, index) => {
        if (solution[cell]) renumber.set(digits[index], solution[cell]);
      });
      cells.forEach((cell, index) => { solution[cell] = renumber.get(digits[index]) || digits[index]; });
    }
    return solution;
  }

  function jigsawRegions(solution, random) {
    const layout = makeLayout('classic');
    const original = new Uint8Array(81);
    layout.boxes.forEach((box, index) => box.cells.forEach(cell => { original[cell] = index; }));
    const ownership = original.slice();

    function isConnected(start, region) {
      const reached = new Set([start]);
      for (const cell of reached) {
        for (const next of layout.adjacent[cell]) if (ownership[next] === region) reached.add(next);
      }
      return reached.size === 9;
    }

    let changes = 0;
    for (let attempt = 0; attempt < 240 && changes < 15; attempt++) {
      const source = randomItem(layout.cells, random);
      const first = ownership[source];
      const touching = layout.adjacent[source].filter(cell => ownership[cell] !== first);
      if (!touching.length) continue;
      const second = ownership[randomItem(touching, random)];
      const target = layout.cells.find(cell => ownership[cell] === second && solution[cell] === solution[source]);
      ownership[source] = second;
      ownership[target] = first;
      if (isConnected(source, second) && isConnected(target, first)) changes++;
      else {
        ownership[source] = first;
        ownership[target] = second;
      }
    }
    if (ownership.filter((region, cell) => region !== original[cell]).length < 6) return null;
    return layout.boxes.map((_, index) => layout.cells.filter(cell => ownership[cell] === index));
  }

  function makeCages(layout, solution, random, level) {
    const killer = layout.variant.id === 'killer';
    const pending = new Set(shuffle(layout.cells, random));
    const cages = [];
    let longMinus = false;
    while (pending.size) {
      const start = pending.values().next().value;
      pending.delete(start);
      const cells = [start];
      const lengths = killer ? [2, 2, 3, 3, 4]
        : level === 'extreme' ? [2, 3, 3, 4, 4, 5] : [2, 2, 3];
      const length = randomItem(lengths, random);
      while (cells.length < length) {
        const next = [...new Set(cells.flatMap(cell => layout.adjacent[cell]))].filter(cell =>
          pending.has(cell) && (!killer || cells.every(other => solution[other] !== solution[cell])));
        if (!next.length) break;
        const added = randomItem(next, random);
        pending.delete(added);
        cells.push(added);
      }
      cells.sort((a, b) => a - b);
      const values = cells.map(cell => solution[cell]);
      const options = ['+', 'x'];
      if (values.length === 2) {
        if (values[0] !== values[1]) options.push('-');
        if (Number.isInteger(cageTotal(values, '/')) && values[0] !== values[1]) options.push('/');
      }
      const longMinusPossible = !killer && cells.length >= 3 && cageTotal(values, '-') > 0;
      if (longMinusPossible) options.push('-');
      const operation = cells.length === 1 ? '=' : killer ? '+'
        : longMinusPossible && !longMinus ? '-' : randomItem(options, random);
      if (cells.length >= 3 && operation === '-') longMinus = true;
      cages.push({ type: 'cage', cells, operation, total: cageTotal(values, operation) });
    }
    return cages;
  }

  function makePaths(layout, solution, random, type) {
    const clues = [];
    const taken = new Set();
    const isArrow = type === 'arrow';
    function extend(path, sum, length) {
      if (isArrow && path.length >= 3 && sum === solution[path[0]]) return path;
      if (!isArrow && path.length === length) return path;
      if (path.length === length || (isArrow && sum >= solution[path[0]])) return null;
      const last = path[path.length - 1];
      for (const next of shuffle(layout.adjacent[last], random)) {
        if (taken.has(next) || path.includes(next) || (!isArrow && solution[next] <= solution[last])) continue;
        const found = extend([...path, next], sum + solution[next], length);
        if (found) return found;
      }
      return null;
    }
    for (const cell of shuffle(layout.cells, random)) {
      if (taken.has(cell)) continue;
      const length = isArrow || random() < 0.5 ? 4 : 3;
      const path = extend([cell], 0, length);
      if (!path) continue;
      clues.push({ type, cells: path });
      for (const part of path) taken.add(part);
      if (clues.length === 6) break;
    }
    return clues;
  }

  function makeDots(layout, solution, random) {
    const options = [];
    for (const cell of layout.cells) {
      for (const next of layout.adjacent[cell]) {
        if (next < cell) continue;
        const a = solution[cell];
        const b = solution[next];
        const colors = [];
        if (Math.abs(a - b) === 1) colors.push('white');
        if (Math.min(a, b) * 2 === Math.max(a, b)) colors.push('black');
        if (colors.length) options.push({ type: 'dot', cells: [cell, next], color: randomItem(colors, random) });
      }
    }
    const order = shuffle(options, random);
    const first = ['white', 'black'].map(color => order.find(dot => dot.color === color)).filter(Boolean);
    return [...first, ...order.filter(dot => !first.includes(dot))].slice(0, 24);
  }

  function sandwichClues(layout, solution) {
    return layout.groups.filter(group => group.type === 'row' || group.type === 'column').map(group => {
      const line = group.cells.map(cell => solution[cell]);
      const ends = [line.indexOf(1), line.indexOf(9)].sort((a, b) => a - b);
      return { type: 'sandwich', cells: group.cells, total: cageTotal(line.slice(ends[0] + 1, ends[1]), '+'),
        direction: group.type };
    });
  }

  function buildClues(layout, solution, random, level) {
    const { id, family } = layout.variant;
    if (id === 'killer' || family === 'math') return makeCages(layout, solution, random, level);
    if (id === 'thermo' || id === 'arrow') return makePaths(layout, solution, random, id);
    if (id === 'kropki') return makeDots(layout, solution, random);
    if (id === 'sandwich') return sandwichClues(layout, solution);
    return [];
  }

  // Ei veksling av to tal i fire hjørner kan gje to løysingar med berre dei
  // vanlege reglane. Bruk slike ruter til å gje eit særspor reelt arbeid.
  function ambiguity(layout, solution, random) {
    const { size, width, variant, constraints } = layout;
    if (!constraints.length && variant.id !== 'samurai') return [];
    const frames = variant.id === 'samurai' ? layout.boards.filter((_, index) => index !== 2) : layout.boards;
    const domains = domainsFor(layout, solution);
    for (const frame of shuffle(frames, random)) {
      const rectangle = [];
      const at = (x, y) => (frame.y + y) * width + frame.x + x;
      for (let top = 0; top < size - 1; top++) {
        for (let bottom = top + 1; bottom < size; bottom++) {
          for (let left = 0; left < size - 1; left++) {
            for (let right = left + 1; right < size; right++) {
              if (variant.boxWidth && Math.floor(top / variant.boxHeight) !== Math.floor(bottom / variant.boxHeight)
                && Math.floor(left / variant.boxWidth) !== Math.floor(right / variant.boxWidth)) continue;
              const cells = [at(left, top), at(right, top), at(left, bottom), at(right, bottom)];
              const [a, b, c, d] = cells.map(cell => solution[cell]);
              if (a === d && b === c && a !== b) rectangle.push(cells);
            }
          }
        }
      }
      for (const cells of shuffle(rectangle, random)) {
        if (variant.id === 'samurai') {
          const shared = cells.filter(cell => {
            const x = cell % width;
            const y = Math.floor(cell / width);
            return x >= 6 && x < 15 && y >= 6 && y < 15;
          }).length;
          if (shared > 0 && shared < 4) return cells;
          continue;
        }
        const alternate = domains.slice();
        cells.forEach((cell, index) => { alternate[cell] = bit(solution[cells[index ^ 1]]); });
        if (constraints.some(rule => rule.cells.some(cell => cells.includes(cell)) && !rule.supports(rule, alternate))) {
          return cells;
        }
      }
    }
    return [];
  }

  Sudoku.patterns = { regularSolution, samuraiSolution, jigsawRegions, buildClues, ambiguity };
})(globalThis, globalThis.Sudoku);
