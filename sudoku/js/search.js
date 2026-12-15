/* Fullstendig søk med kandidatfiltrering. Stans ved den andre løysinga. */
(function (global, Sudoku) {
  'use strict';

  const { bit, valueOf, count, single, digits, domainsFor } = Sudoku.constraints;

  function propagate(model, domains) {
    const processed = new Uint8Array(domains.length);
    for (;;) {
      let changed = false;
      for (const cell of model.cells) {
        const mask = domains[cell];
        if (!mask) return false;
        if (!single(mask) || processed[cell]) continue;
        processed[cell] = 1;
        for (const other of model.peers[cell]) {
          if (!(domains[other] & mask)) continue;
          domains[other] &= ~mask;
          if (!domains[other]) return false;
          changed = true;
        }
      }
      for (const group of model.groups) {
        let present = 0;
        let repeated = 0;
        for (const cell of group.cells) {
          repeated |= present & domains[cell];
          present |= domains[cell];
        }
        if (present !== model.full) return false;
        const unique = present & ~repeated;
        if (!unique) continue;
        for (const cell of group.cells) {
          const forced = domains[cell] & unique;
          if (!forced) continue;
          if (!single(forced)) return false;
          if (forced === domains[cell]) continue;
          domains[cell] = forced;
          changed = true;
        }
      }
      for (const rule of model.constraints) {
        const allowed = rule.supports(rule, domains);
        if (!allowed) return false;
        for (let index = 0; index < rule.cells.length; index++) {
          const cell = rule.cells[index];
          if (domains[cell] === allowed[index]) continue;
          domains[cell] = allowed[index];
          changed = true;
        }
      }
      if (!changed) return true;
    }
  }

  function search(model, values, options = {}) {
    const { limit = 2, nodeLimit = 35000, timeLimit = 2000, random } = options;
    const deadline = performance.now() + timeLimit;
    const order = random ? global.Vy.shuffle(model.cells, random) : model.cells;
    let nodes = 0;
    let found = 0;
    let solution = null;
    let aborted = false;

    function visit(domains) {
      nodes++;
      if (nodes > nodeLimit || ((nodes & 15) === 1 && performance.now() > deadline)) {
        aborted = true;
        return;
      }
      if (!propagate(model, domains)) return;
      let fewest = model.size + 1;
      let chosen = -1;
      for (const cell of order) {
        const length = count(domains[cell]);
        if (length === 1 || length >= fewest) continue;
        chosen = cell;
        fewest = length;
        if (length === 2) break;
      }
      if (chosen === -1) {
        found++;
        if (!solution) solution = Array.from(domains, valueOf);
        return;
      }
      const choices = digits(domains[chosen]);
      for (const value of random ? global.Vy.shuffle(choices, random) : choices) {
        const branch = domains.slice();
        branch[chosen] = bit(value);
        visit(branch);
        if (aborted || found >= limit) break;
      }
    }

    if (model.cells.some(cell => !Number.isInteger(values[cell]) || values[cell] < 0 || values[cell] > model.size)) {
      return { count: 0, solution, aborted, nodes };
    }
    visit(domainsFor(model, values));
    return { count: found, solution, aborted, nodes };
  }

  function conflicts(model, values) {
    const invalid = new Set();
    const domains = domainsFor(model, values);
    for (const cell of model.cells) {
      if (!values[cell]) continue;
      for (const other of model.peers[cell]) {
        if (values[cell] === values[other]) {
          invalid.add(cell);
          invalid.add(other);
        }
      }
    }
    for (const rule of model.constraints) {
      if (rule.supports(rule, domains)) continue;
      for (const cell of rule.cells) if (values[cell]) invalid.add(cell);
    }
    return invalid;
  }

  Sudoku.search = { solve: search, conflicts };
})(globalThis, globalThis.Sudoku);
