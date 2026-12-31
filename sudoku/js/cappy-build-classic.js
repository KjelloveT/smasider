// Shared between the offline bank builder and the browser worker.
globalThis.CappyClassicBuilder = (() => {
  // Independent exhaustive row search, stopping at the second solution.
  function solutions(map) {
    const n = Math.sqrt(map.length);
    const found = [];
    function visit(path, cols, areas, prev) {
      if (path.length === n) return found.push(path);
      for (let c = 0; c < n && found.length < 2; c++) {
        const i = path.length * n + c;
        if (Math.abs(c - prev) <= 1 || cols & (1 << c) || areas & (1 << map[i])) continue;
        visit([...path, i], cols | (1 << c), areas | (1 << map[i]), c);
      }
    }
    visit([], 0, 0, -2);
    return found;
  }

  function grow(n, seed) {
    const random = Vy.rng(seed);
    const columns = Array.from({ length: n }, (_, i) => i);
    let path, fuel = 20000;
    do {
      if (!--fuel) return null;
      path = Vy.shuffle(columns, random);
    } while (path.some((c, i) => Math.abs(c - path[i - 1]) <= 1));
    const map = Array(n * n).fill(null);
    const edges = [];
    // Vary expansion rates for larger boards so small regions can survive.
    const slow = n === 8 ? Vy.shuffle(columns, random).slice(0, 4) : [];
    function paint(i, area) {
      map[i] = area;
      for (const j of [i - n, i + n, i - 1, i + 1]) {
        if (map[j] === null && Math.abs(i % n - j % n) <= 1) edges.push([j, area]);
      }
    }
    path.forEach((c, r) => paint(r * n + c, r));
    while (edges.length) {
      if (!--fuel) return null;
      const [j, area] = edges.splice(Math.floor(random() * edges.length), 1)[0];
      if (map[j] !== null) continue;
      if (slow.includes(area) && random() < 0.86) edges.unshift([j, area]);
      else paint(j, area);
    }
    // Canonical labels in reading order so labels do not disclose solution rows.
    const labels = [...new Set(map)];
    return map.map(a => labels.indexOf(a)).join('');
  }

  function grade(map, stats = {}, answer) {
    stats.pairs = 0;
    const logic = CappyLogic(map);
    const state = Array(map.length).fill(0);
    let placed = 0, deductions = 0;
    while (placed < Math.sqrt(map.length)) {
      const move = logic.step(state);
      if (!move || !move.targets.length || move.targets.some(i =>
        state[i] || (answer && answer.includes(i) !== (move.value === 1)))) return -1;
      if (move.pairs) stats.pairs++;
      if (move.value === 1) placed++;
      else deductions++;
      for (const i of move.targets) state[i] = move.value;
    }
    return deductions;
  }

  return { solutions, grade, grow };
})();
