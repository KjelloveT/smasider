/* Felles løysingssteg for hint og vanskegrad. Alle stega er logiske slutningar. */
(function (Sudoku) {
  'use strict';

  const { bit, valueOf, single, count, domainsFor } = Sudoku.constraints;
  const intersectionsByGroups = new WeakMap();

  function applyPlacement(model, domains, values, cell, value) {
    values[cell] = value;
    const mask = bit(value);
    domains[cell] = mask;
    for (const peer of model.peers[cell]) {
      if (values[peer] === value) return false;
      if (values[peer]) continue;
      domains[peer] &= ~mask;
      if (!domains[peer]) return false;
    }
    return true;
  }

  function hiddenSingle(model, domains, values) {
    for (const group of model.groups) {
      let seen = 0;
      let repeated = 0;
      for (const cell of group.cells) {
        repeated |= seen & domains[cell];
        seen |= domains[cell];
      }
      if (seen !== model.full) return { invalid: true };
      const unique = seen & ~repeated;
      for (const cell of group.cells) {
        if (values[cell]) continue;
        const possible = domains[cell] & unique;
        if (possible && !single(possible)) return { invalid: true };
        if (possible) return { kind: 'hidden', cell, value: valueOf(possible), group, focus: group.cells };
      }
    }
    return null;
  }

  function clueStep(model, domains) {
    for (const rule of model.constraints) {
      const allowed = rule.supports(rule, domains);
      if (!allowed) return { invalid: true };
      const changes = rule.cells.map((cell, index) => ({ cell, before: domains[cell], mask: allowed[index] }))
        .filter(change => change.before !== change.mask);
      if (changes.length) return { kind: 'clue', clue: rule.clue, focus: rule.cells, changes };
    }
    return null;
  }

  function pairStep(model, domains, values) {
    for (const { cells } of model.groups) {
      for (let i = 0; i < cells.length - 1; i++) {
        const first = cells[i];
        const pair = domains[first];
        if (values[first] || count(pair) !== 2) continue;
        const matches = cells.filter(cell => domains[cell] === pair);
        if (matches.length !== 2 || matches[0] !== first) continue;
        const changes = cells.filter(cell => domains[cell] !== pair && (domains[cell] & pair))
          .map(cell => ({ cell, before: domains[cell], mask: domains[cell] & ~pair }));
        if (changes.length) return { kind: 'pair', focus: matches, changes };
      }
    }
    return null;
  }

  function intersections(groups) {
    if (intersectionsByGroups.has(groups)) return intersectionsByGroups.get(groups);
    const result = [];
    const members = groups.map(group => new Set(group.cells));
    for (let left = 0; left < groups.length; left++) {
      for (let right = left + 1; right < groups.length; right++) {
        const shared = groups[left].cells.filter(cell => members[right].has(cell));
        if (shared.length < 2 || shared.length === groups[left].cells.length) continue;
        const leftOnly = groups[left].cells.filter(cell => !members[right].has(cell));
        const rightOnly = groups[right].cells.filter(cell => !members[left].has(cell));
        result.push({ shared, source: leftOnly, target: rightOnly });
        result.push({ shared, source: rightOnly, target: leftOnly });
      }
    }
    intersectionsByGroups.set(groups, result);
    return result;
  }

  function intersectionStep(model, domains) {
    for (const { shared, source, target } of intersections(model.groups)) {
      const inside = shared.reduce((mask, cell) => mask | domains[cell], 0);
      const outside = source.reduce((mask, cell) => mask | domains[cell], 0);
      const locked = inside & ~outside;
      if (!locked) continue;
      const changes = target.filter(cell => domains[cell] & locked)
        .map(cell => ({ cell, before: domains[cell], mask: domains[cell] & ~locked }));
      if (changes.length) return { kind: 'intersection', focus: shared, changes };
    }
    return null;
  }

  function analyze(model, start, forHint = false) {
    const values = Uint8Array.from(start);
    const domains = domainsFor(model, values);
    const empty = model.cells.filter(cell => !values[cell]);
    const stats = { empty: empty.length, waves: 0, narrow: 0, hidden: 0, clue: 0, advanced: 0 };
    const steps = [];
    const result = (status) => ({ status, stats, steps, values });
    for (const cell of model.cells) {
      if (values[cell] && !applyPlacement(model, domains, values, cell, values[cell])) return result('invalid');
    }

    let remaining = empty.length;
    while (remaining) {
      const forced = [];
      for (const cell of empty) if (!values[cell] && single(domains[cell])) forced.push(cell);
      if (forced.length) {
        stats.waves++;
        if (remaining >= Math.max(4, model.size / 2) && forced.length <= Math.max(1, Math.floor(remaining / 18))) {
          stats.narrow++;
        }
        if (forHint) {
          const cell = forced[0];
          const focus = model.peers[cell].filter(peer => values[peer]);
          steps.push({ kind: 'single', cell, value: valueOf(domains[cell]), focus });
          return result('hint');
        }
        for (const cell of forced) {
          if (!applyPlacement(model, domains, values, cell, valueOf(domains[cell]))) return result('invalid');
        }
        remaining -= forced.length;
        continue;
      }

      const hidden = hiddenSingle(model, domains, values);
      if (hidden?.invalid) return result('invalid');
      if (hidden) {
        stats.hidden++;
        if (forHint) {
          steps.push(hidden);
          return result('hint');
        }
        if (!applyPlacement(model, domains, values, hidden.cell, hidden.value)) return result('invalid');
        remaining--;
        continue;
      }

      const step = clueStep(model, domains) || pairStep(model, domains, values) || intersectionStep(model, domains);
      if (!step) return result('stuck');
      if (step.invalid || step.changes.some(change => !change.mask)) return result('invalid');
      if (step.kind === 'clue') stats.clue++;
      else stats.advanced++;
      for (const { cell, mask } of step.changes) domains[cell] = mask;
      if (forHint) steps.push(step);
    }
    if (model.constraints.some(rule => !rule.supports(rule, domains))) return result('invalid');
    return result('solved');
  }

  function difficulty(stats, variant) {
    // På 4 × 4 held det oftast med einslege kandidatar. Fleire avhengige
    // rundar med slike plasseringar gjev dei tre nivåa for mini-brettet.
    if (variant.id === 'mini4') return stats.waves < 2 ? 'easy' : stats.waves < 3 ? 'medium' : 'hard';
    const scale = Math.max(1, stats.empty / 55);
    const deduction = (1.6 * stats.hidden + 1.4 * stats.clue + 0.9 * stats.narrow) / scale;
    const math = variant.family === 'math';
    const hard = math && variant.size === 4 ? 4.8 : math ? 6.8 : 5.8;
    if (stats.advanced || deduction >= hard) return 'hard';
    if (deduction >= (math ? 3.5 : 1.45) || stats.waves >= 7) return 'medium';
    return 'easy';
  }

  Sudoku.logic = { analyze, difficulty };
})(globalThis.Sudoku);
