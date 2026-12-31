// 0 = open, 1 = capybara, 2 = excluded. No solution lookup.
globalThis.CappyLogic = function (map) {
  const n = Math.sqrt(map.length);
  const indices = Array.from(map, (_, i) => i);
  const row = i => Math.floor(i / n);
  const col = i => i % n;
  const position = i => 'rad ' + (row(i) + 1) + ', kolonne ' + (col(i) + 1);
  function clash(a, b) {
    if (row(a) === row(b)) return 'same rad';
    if (col(a) === col(b)) return 'same kolonne';
    if (map[a] === map[b]) return 'same område';
    if (Math.abs(row(a) - row(b)) === 1 && Math.abs(col(a) - col(b)) === 1) return 'skrå naboar';
    return '';
  }
  const groups = [];
  for (let k = 0; k < n; k++) {
    groups.push(
      { name: 'område ' + String.fromCharCode(65 + k), cells: indices.filter(i => +map[i] === k) },
      { name: 'rad ' + (k + 1), cells: indices.filter(i => row(i) === k) },
      { name: 'kolonne ' + (k + 1), cells: indices.filter(i => col(i) === k) }
    );
  }

  function inspect(state) {
    const placed = indices.filter(i => state[i] === 1);
    for (const a of placed) {
      for (const b of placed) {
        if (a < b && clash(a, b)) return { conflict: [a, b], reason: clash(a, b) };
      }
    }
    const open = indices.filter(i => !state[i] && !placed.some(j => clash(i, j)));
    const remaining = groups.filter(g => !g.cells.some(i => state[i] === 1))
      .map(g => ({ name: g.name, options: g.cells.filter(i => open.includes(i)) }))
      .sort((a, b) => a.options.length - b.options.length);
    return { open, remaining };
  }

  // Every possible placement in one group excludes the same outside cells.
  function step(state) {
    const { open, remaining } = inspect(state);
    if (!remaining?.length || !remaining[0].options.length) return null;
    for (const { name, options } of remaining) {
      if (options.length === 1) return { name, options, targets: options, value: 1 };
      const targets = open.filter(i => !options.includes(i) && options.every(j => clash(i, j)));
      if (targets.length) return { name, options, targets, value: 2 };
    }
    return null;
  }
  // Replay proven deductions only. A speculative mark must never become a premise.
  function nextHint(state) {
    const proof = state.map(() => 0);
    const { open } = inspect(state);
    if (!open) return null;
    const prior = [];
    for (let move; (move = step(proof));) {
      const targets = move.targets.filter(i => move.value === 1 ? state[i] !== 1 : state[i] === 1 || open.includes(i));
      if (targets.length) {
        const group = groups.find(g => g.name === move.name);
        const excluded = group.cells.filter(i => !move.options.includes(i));
        // Explain just the prior steps that removed alternatives in this group.
        const reasons = [];
        for (const prev of prior) {
          const blocked = excluded.filter(i => prev.value === 1
            ? clash(i, prev.targets[0]) && !proof[i]
            : prev.targets.includes(i));
          if (blocked.length) reasons.push({ ...prev, blocked });
        }
        return { ...move, targets, reasons };
      }
      for (const i of move.targets) proof[i] = move.value;
      prior.push(move);
    }
    return null;
  }

  return { inspect, step, position, clash, nextHint };
};
