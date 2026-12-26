/* Særreglar som snevrar inn dei moglege tala i rutene dei gjeld. */
(function (Sudoku) {
  'use strict';

  const bit = value => 1 << (value - 1);
  const valueOf = mask => 32 - Math.clz32(mask);
  const single = mask => Boolean(mask) && (mask & (mask - 1)) === 0;

  function count(mask) {
    mask -= (mask >>> 1) & 0x5555;
    mask = (mask & 0x3333) + ((mask >>> 2) & 0x3333);
    mask = (mask + (mask >>> 4)) & 0x0f0f;
    return (mask + (mask >>> 8)) & 0x1f;
  }

  function digits(mask) {
    const values = [];
    for (let bits = mask; bits; bits &= bits - 1) values.push(valueOf(bits & -bits));
    return values;
  }

  function cageTotal(values, operation) {
    if (operation === '=') return values[0];
    if (operation === '-') return values.length >= 2
      ? 2 * Math.max(...values) - cageTotal(values, '+') : NaN;
    if (operation === '/') return values.length === 2
      ? Math.max(values[0], values[1]) / Math.min(values[0], values[1]) : NaN;
    if (operation === 'x') return values.reduce((total, value) => total * value, 1);
    return values.reduce((total, value) => total + value, 0);
  }

  const operationsByLength = [['='], ['+', 'x', '-', '/'], ['+', 'x']];
  const longOperations = ['+', 'x', '-'];

  function cageOperations(length, longSubtraction) {
    return length >= 3 && longSubtraction ? longOperations : operationsByLength[Math.min(2, length - 1)];
  }

  function tupleFits(clue, values, operations) {
    if (clue.type === 'cage') {
      return operations.some(operation => cageTotal(values, operation) === clue.total);
    }
    if (clue.type === 'arrow') return values[0] === cageTotal(values.slice(1), '+');
    if (clue.type === 'thermo') return values.every((value, index) => !index || value > values[index - 1]);
    if (clue.type === 'dot') {
      return clue.color === 'white' ? Math.abs(values[0] - values[1]) === 1
        : 2 * Math.min(...values) === Math.max(...values);
    }
    return false;
  }

  function makeTuples(layout, clue, longSubtraction) {
    const { size, variant, peers } = layout;
    const cells = clue.cells;
    const combinations = [];
    const values = [];
    const distinct = cells.map((cell, index) => cells.slice(0, index).map(other =>
      variant.id === 'killer' || peers[cell].includes(other)));

    let operations;
    if (clue.type === 'cage') {
      const allowed = cageOperations(cells.length, longSubtraction);
      operations = clue.operation === '?' ? allowed : [clue.operation];
      if (operations.some(operation => !allowed.includes(operation))) return new Uint16Array(0);
    }
    // Reject partial totals that cannot reach the target in a large cage.
    const prune = variant.id === 'math9' && clue.type === 'cage' && cells.length >= 4;
    const sumAllowed = prune && operations.includes('+');
    const productAllowed = prune && operations.includes('x');
    const minusAllowed = prune && operations.includes('-');
    const maxFactors = productAllowed && Array.from({ length: cells.length + 1 }, (_, i) => size ** i);

    function visit(index, sum = 0, product = 1, largest = 0) {
      if (prune) {
        const left = cells.length - index;
        const sumFits = sumAllowed && sum + left <= clue.total && sum + left * size >= clue.total;
        const productFits = productAllowed && clue.total % product === 0
          && product * maxFactors[left] >= clue.total;
        // The largest digit is either already present or still to come.
        const minusFits = minusAllowed && (left
          ? Math.max(2 * largest - sum - left, size - sum - left + 1) >= clue.total
          : 2 * largest - sum === clue.total);
        if (!sumFits && !productFits && !minusFits) return;
      }
      if (index === cells.length) {
        if (tupleFits(clue, values, operations)) combinations.push(...values.map(bit));
        return;
      }
      const increasing = clue.type === 'thermo';
      const start = increasing ? (values[index - 1] || 0) + 1 : 1;
      const end = increasing ? size - (cells.length - index - 1) : size;
      for (let value = start; value <= end; value++) {
        if (distinct[index].some((needed, other) => needed && values[other] === value)) continue;
        values[index] = value;
        if (prune) visit(index + 1, sum + value, product * value, Math.max(largest, value));
        else visit(index + 1);
      }
    }

    visit(0);
    return Uint16Array.from(combinations);
  }

  function tupleSupports(constraint, domains) {
    const { cells, tuples } = constraint;
    const wanted = cells.map(cell => domains[cell]);
    const allowed = new Uint32Array(cells.length);
    for (let offset = 0; offset < tuples.length; offset += cells.length) {
      let index = 0;
      for (; index < cells.length; index++) {
        if (!(tuples[offset + index] & wanted[index])) break;
      }
      if (index !== cells.length) continue;
      let complete = true;
      for (let position = 0; position < cells.length; position++) {
        allowed[position] |= tuples[offset + position];
        if (allowed[position] !== wanted[position]) complete = false;
      }
      if (complete) return wanted;
    }
    return allowed[0] ? allowed : null;
  }

  const sandwichEnds = bit(1) | bit(9);
  const sandwichMiddle = (bit(9) - 1) & ~bit(1);
  const sandwichMasks = Array.from({ length: 8 }, () => new Map());
  for (let mask = 0; mask < bit(9); mask += 2) {
    const values = digits(mask);
    const sum = cageTotal(values, '+');
    const byLength = sandwichMasks[values.length];
    if (!byLength.has(sum)) byLength.set(sum, []);
    byLength.get(sum).push(mask);
  }

  function sandwichSupports(constraint, domains) {
    const { cells, total } = constraint.clue;
    const wanted = cells.map(cell => domains[cell]);
    const allowed = new Uint32Array(cells.length);
    for (let start = 0; start < cells.length - 1; start++) {
      if (!(wanted[start] & sandwichEnds)) continue;
      for (let end = start + 1; end < cells.length; end++) {
        const first = ((wanted[start] & bit(1)) && (wanted[end] & bit(9)) ? bit(1) : 0)
          | ((wanted[start] & bit(9)) && (wanted[end] & bit(1)) ? bit(9) : 0);
        if (!first) continue;
        const last = first === sandwichEnds ? first : sandwichEnds ^ first;
        for (const inside of sandwichMasks[end - start - 1].get(total) || []) {
          const outside = sandwichMiddle ^ inside;
          // An overestimate on partial domains. On a filled line the all-different
          // rule makes this check exact, including the order of the endpoints.
          const match = wanted.map((mask, index) => mask & (
            index === start ? first : index === end ? last : index > start && index < end ? inside : outside));
          if (match.some(mask => !mask)) continue;
          for (let index = 0; index < cells.length; index++) allowed[index] |= match[index];
          if (allowed.every((mask, index) => mask === wanted[index])) return wanted;
        }
      }
    }
    return allowed[0] ? allowed : null;
  }

  function makeModel(puzzle) {
    const layout = Sudoku.puzzles.makeLayout(puzzle.variant, puzzle.regions);
    const math = layout.variant.family === 'math';
    const hidden = math && puzzle.hideOperation;
    const longSubtraction = math && puzzle.longSubtraction === true;
    const constraints = (puzzle.clues || []).map(original => {
      const clue = hidden && original.type === 'cage' ? { ...original, operation: '?' } : original;
      return {
        clue,
        cells: clue.cells,
        tuples: clue.type === 'sandwich' ? null : makeTuples(layout, clue, longSubtraction),
        supports: clue.type === 'sandwich' ? sandwichSupports : tupleSupports
      };
    });
    return { ...layout, constraints, full: (1 << layout.size) - 1 };
  }

  function domainsFor(model, values) {
    return Uint32Array.from(model.active, (active, cell) =>
      !active ? 0 : values[cell] ? bit(values[cell]) : model.full);
  }

  Sudoku.constraints = { bit, valueOf, single, count, digits, cageTotal, cageOperations, makeModel, domainsFor };
})(globalThis.Sudoku);
