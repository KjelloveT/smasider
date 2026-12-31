// v1 identifies one proposal, never the outcome of a timed search.
globalThis.CappyGenerate = (() => {
  const classic = CappyClassicBuilder, family = CappyFamilyBuilder;
  const bands = { duo: [33, 53], small: [24, 39], compass: [44, 56], trio: [84, 113] };
  const originals = new Set();
  const adjacent = (i, n) => [i - n, i + n, i - 1, i + 1]
    .filter(j => j >= 0 && j < n * n && Math.abs(i % n - j % n) <= 1);

  function normalize(map) {
    const labels = [...new Set(map)];
    const base = /[A-Z]/.test(map) ? 65 : 48;
    return Array.from(map, a => String.fromCharCode(base + labels.indexOf(a))).join('');
  }

  function canonical(map) {
    const n = Math.sqrt(map.length);
    let best = normalize(map);
    for (let r = 0; r < 4; r++) {
      const mirror = Array.from(map, (_, i) => map[i + n - 1 - 2 * (i % n)]).join('');
      map = Array.from(map, (_, i) => mirror[(i % n) * n + Math.floor(i / n)]).join('');
      for (const key of [normalize(mirror), normalize(map)]) if (key < best) best = key;
    }
    return best;
  }

  for (const list of Object.values(CappyBank)) for (const map of list) originals.add(canonical(map));
  for (const list of Object.values(CappyFamilyBank)) for (const b of list) originals.add(canonical(b.map));

  // Transfer a boundary square only if the donor remains connected.
  const protectedCells = new Map();
  function reshape(id, board, rng) {
    const cells = [...board.map], n = Math.sqrt(cells.length);
    let left = 3 + Math.floor(rng() * Math.ceil(n / 2));
    const protect = rng() < 0.65;
    if (protect && !protectedCells.has(board.map)) {
      const marks = cells.map(() => 0);
      if (CappyBank[id]) {
        for (const i of classic.solutions(board.map)[0]) marks[i] = 1;
      } else family.measure(id, board, true, marks);
      protectedCells.set(board.map, marks);
    }
    for (const i of Vy.shuffle(cells.map((_, j) => j), rng)) {
      if (protect && protectedCells.get(board.map)[i] === 1) continue;
      const old = cells[i];
      const choices = adjacent(i, n).filter(j => cells[j] !== old);
      if (!choices.length) continue;
      cells[i] = cells[choices[Math.floor(rng() * choices.length)]];
      const start = cells.indexOf(old);
      const seen = new Set([start]);
      for (const j of seen) for (const k of adjacent(j, n)) if (cells[k] === old) seen.add(k);
      if (start < 0 || cells.some((a, j) => a === old && !seen.has(j))) cells[i] = old;
      else if (!--left) break;
    }
    if (left) return null;
    // Vary orientation only after changing the partition. The canonical
    // comparison below still rejects every symmetry of every fixed puzzle.
    let map = cells.join(''), clues = board.clues;
    for (let turns = Math.floor(rng() * 4); turns; turns--) {
      const rotate = i => i % n * n + n - 1 - Math.floor(i / n);
      const next = [];
      for (let i = 0; i < map.length; i++) next[rotate(i)] = map[i];
      map = next.join('');
      if (clues) clues = Object.fromEntries(Object.entries(clues).map(([i, dirs]) =>
        [rotate(+i), [...dirs].map(d => (+d + 1) % 4).sort().join('')]));
    }
    return { map: normalize(map), clues };
  }

  function proposal(id, level, seed) {
    const rng = Vy.rng(seed);
    const bank = CappyBank[id];
    if (rng() < (bank && +id < 7 ? 0.85 : 0.2)) {
      if (!bank) return family.puzzle(id, seed);
      const map = classic.grow(+id, seed);
      return map && { map };
    }
    const index = Math.floor(rng() * (bank ? bank.length : 25));
    return reshape(id, bank ? { map: bank[index] } : CappyFamilyBank[id][level * 25 + index], rng);
  }

  function verify(id, level, seed, worksheet = false) {
    const board = proposal(id, level, seed);
    if (!board) return null;
    const { map, clues } = board;
    const key = canonical(map);
    if (originals.has(key)) return null;
    let solution;
    if (CappyBank[id]) {
      const answers = classic.solutions(map);
      if (answers.length !== 1) return null;
      solution = answers[0];
      const stats = {};
      const score = classic.grade(map, stats, answers[0]);
      if (score < [0, 3, 6, 9][id - 5] || score > [2, 5, Infinity, Infinity][id - 5]) return null;
      if (+id === 8 && stats.pairs < 2) return null;
    } else {
      const marks = Array(map.length).fill(0);
      const grade = family.measure(id, board, level === 2, marks);
      if (!grade || grade.largest > 20) return null;
      if (level === 2 ? grade.combined < 2 :
        level === 0 ? grade.score > bands[id][0] : grade.score < bands[id][1]) return null;
      const [n, q, k] = family.sizes[id];
      try {
        const answers = family.search(n, q, null, map, k, clues, 100000);
        if (answers.length !== 1 || marks.some((v, i) => (v === 1) !== answers[0].includes(i))) return null;
        solution = answers[0];
        if (clues && family.search(n, q, null, map, k, {}, 100000).length !== 2) return null;
      } catch (error) {
        if (error instanceof RangeError) return null;
        throw error;
      }
    }
    return { board, key, ...(worksheet ? { solution } : {}), code: id + '-v1-' + level + '-' + seed.toString(36) };
  }
  return { canonical, verify };
})();
