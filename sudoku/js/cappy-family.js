// Quota variants. Only visible rules and marks enter the deduction engine.
globalThis.CappyFamily = function (mode, { map, clues = {} }) {
  const n = Math.sqrt(map.length);
  const quota = mode === 'trio' ? 3 : 2;
  const areaQuota = mode === 'small' ? 1 : quota;
  const indices = Array.from(map, (_, i) => i);
  const row = i => Math.floor(i / n), col = i => i % n;
  const position = i => 'rad ' + (row(i) + 1) + ', kolonne ' + (col(i) + 1);
  const near = (i, j) => Math.max(Math.abs(row(i) - row(j)), Math.abs(col(i) - col(j))) === 1;
  const neighbours = indices.map(i => indices.filter(j => near(i, j)));
  const groups = [];
  for (const a of new Set(map)) {
    groups.push({ name: 'område ' + a, cells: indices.filter(i => map[i] === a), limit: areaQuota });
  }
  for (let k = 0; k < n; k++) {
    groups.push({ name: 'rad ' + (k + 1), cells: indices.filter(i => row(i) === k), limit: quota },
      { name: 'kolonne ' + (k + 1), cells: indices.filter(i => col(i) === k), limit: quota });
  }
  const units = indices.map(i => groups.filter(g => g.cells.includes(i)));
  const arrows = Object.entries(clues).map(([key, code]) => {
    const i = +key;
    const rays = [-n, 1, n, -1].map(step => {
      const ray = [];
      for (let j = i + step; map[j] && (Math.abs(step) === n || row(j) === row(i)); j += step) ray.push(j);
      return ray;
    });
    const cases = [];
    for (let d = 1; d < n; d++) {
      const yes = [], no = [];
      rays.forEach((ray, dir) => {
        const win = code.includes(String(dir));
        if (win) yes.push(ray[d - 1]);
        no.push(...ray.slice(0, win ? d - 1 : d));
      });
      if (!yes.includes(undefined)) cases.push({ d, yes, no });
    }
    return { i, cases };
  });

  function inspect(state) {
    const placed = indices.filter(i => state[i] === 1);
    const blocked = new Set(Object.keys(clues).map(Number));
    for (const i of placed) {
      if (clues[i]) return { conflict: [i], reason: 'pilruta skal vere tom' };
      for (const j of neighbours[i]) {
        if (state[j] === 1) return { conflict: [i, j], reason: 'naboar' };
        blocked.add(j);
      }
    }
    const needs = new Map();
    for (const g of groups) {
      const used = g.cells.filter(i => state[i] === 1);
      if (used.length > g.limit) return { conflict: used, reason: 'for mange i ' + g.name };
      if (used.length === g.limit) g.cells.forEach(i => blocked.add(i));
      needs.set(g, g.limit - used.length);
    }
    const open = indices.filter(i => !state[i] && !blocked.has(i));
    const available = new Set(open);
    const remaining = groups.filter(g => needs.get(g)).map(g => ({
      name: g.name, need: needs.get(g), options: g.cells.filter(i => available.has(i))
    })).sort((a, b) => a.options.length - b.options.length);
    function fits(set) {
      for (let k = 0; k < set.length; k++) {
        const i = set[k];
        for (let j = 0; j < k; j++) if (near(i, set[j])) return false;
        for (const g of units[i]) {
          if (needs.get(g) < set.length && set.filter(j => g.cells.includes(j)).length > needs.get(g)) return false;
        }
      }
      return true;
    }
    const lights = [];
    for (const { i, cases } of arrows) {
      const legal = cases.filter(({ yes, no }) => !no.some(j => state[j] === 1) &&
        yes.every(j => state[j] === 1 || available.has(j)) && fits(yes.filter(j => !state[j])));
      if (!legal.length) return { conflict: [i], reason: 'ingen mogleg avstand for pila i ' + position(i) };
      lights.push({ i, legal });
    }
    return { remaining, open, fits, lights };
  }

  // A placement in one group needs a compatible placement in the other.
  // Enumerate local configurations only, never search for a completed board.
  function combine(groups, fits) {
    for (const a of groups) {
      for (const b of groups) {
        if (a === b || a.choices.length * b.choices.length > 36) continue;
        const overlap = a.options.filter(i => b.options.includes(i));
        const pairs = [];
        for (const x of a.choices) {
          for (const y of b.choices) {
            if (overlap.some(i => x.includes(i) !== y.includes(i))) continue;
            const union = [...new Set([...x, ...y])];
            if (fits(union)) pairs.push(union);
          }
        }
        if (!pairs.length || pairs.length > 10) continue;
        const forced = a.options.filter(i => pairs.every(pair => pair.includes(i)));
        const invalid = a.options.filter(i => pairs.every(pair => !pair.includes(i)));
        if (!forced.length && !invalid.length) continue;
        return { name: a.name + ' og ' + b.name, groups: [a, b],
          options: [...new Set([...a.options, ...b.options])], choices: pairs,
          targets: forced.length ? forced : invalid, value: forced.length ? 1 : 2 };
      }
    }
    return null;
  }

  function step(state, advanced = true) {
    const { remaining, open, fits, lights } = inspect(state);
    if (!remaining?.length) return null;
    for (const { i, legal } of lights) {
      const name = 'pilruta i ' + position(i);
      for (const value of [1, 2]) {
        const targets = open.filter(j => legal.every(c => (value === 1 ? c.yes : c.no).includes(j)));
        if (targets.length) return { name, value, targets, options: [i], distances: legal.map(c => c.d) };
      }
    }
    const candidates = [];
    for (const { name, options, need } of remaining) {
      if (options.length > 16) continue;
      const choices = [];
      function collect(start, chosen) {
        if (chosen.length === need) { choices.push(chosen); return; }
        for (let k = start; k <= options.length - need + chosen.length; k++) {
          const next = [...chosen, options[k]];
          if (fits(next)) collect(k + 1, next);
        }
      }
      collect(0, []);
      if (!choices.length) return null;
      const base = { name, options, need, choices };
      const forced = choices[0].filter(i => choices.every(c => c.includes(i)));
      if (forced.length) return { ...base, targets: forced, value: 1 };
      const invalid = options.filter(i => choices.every(c => !c.includes(i)));
      if (invalid.length) return { ...base, targets: invalid, value: 2, invalid: true };
      // An outside square may touch at least one animal in every legal arrangement.
      const nearby = new Set(choices[0].flatMap(i => neighbours[i]));
      const targets = open.filter(i => nearby.has(i) && !options.includes(i) &&
        choices.every(c => c.some(j => near(i, j))));
      if (targets.length) return { ...base, targets, value: 2 };
      if (choices.length <= 9) candidates.push(base);
    }
    return advanced ? combine(candidates, fits) : null;
  }

  function nextHint(state) {
    const proof = indices.map(() => 0);
    const { open } = inspect(state);
    if (!open) return null;
    const prior = [];
    for (let move; (move = step(proof));) {
      const targets = move.targets.filter(i => move.value === 1 ? state[i] !== 1 : state[i] === 1 || open.includes(i));
      if (targets.length) {
        const names = (move.groups || [move]).map(g => g.name);
        const scope = groups.filter(g => names.includes(g.name)).flatMap(g => g.cells);
        const relevant = move.distances ? indices.filter(i => row(i) === row(move.options[0]) ||
          col(i) === col(move.options[0])) : scope;
        const reasons = [];
        for (const prev of prior) {
          const blocked = prev.targets.filter(i => relevant.includes(i) ||
            (prev.value === 1 && relevant.some(j => near(i, j))));
          if (blocked.length) reasons.push({ ...prev, blocked });
        }
        return { ...move, targets, reasons };
      }
      prior.push(move);
      for (const i of move.targets) proof[i] = move.value;
    }
    return null;
  }
  return { inspect, step, nextHint, position, quota, areaQuota, near };
};
