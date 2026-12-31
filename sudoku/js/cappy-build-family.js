// Shared between the offline bank builder and the browser worker.
globalThis.CappyFamilyBuilder = (() => {
  const masks = new Map();
  function rows(n, quota) {
    if (!masks.has(n)) {
      const list = [];
      for (let bits = 1; bits < 1 << n; bits++) {
        if (bits & (bits << 1)) continue;
        const cols = Array.from({ length: n }, (_, i) => i).filter(i => bits & (1 << i));
        if (cols.length === quota) list.push({ bits, cols, halo: bits | bits << 1 | bits >> 1 });
      }
      for (const row of list) row.after = list.filter(other => !(other.bits & row.halo));
      masks.set(n, list);
    }
    return masks.get(n);
  }

  function search(n, quota, random, map, areaQuota, clues = {}, limit = 2000000) {
    const result = [], path = [], left = Array(n).fill(quota), areas = Array(n * quota / areaQuota).fill(areaQuota);
    const codes = map && Array.from(map, a => a.charCodeAt(0) - 65);
    const last = codes && areas.map((_, a) => codes.lastIndexOf(a));
    let visited = 0;
    function visit(r, candidates) {
      if (++visited > limit) throw new RangeError("Search budget exceeded");
      if (r === n) {
        const answer = path.flatMap((row, y) => row.cols.map(x => y * n + x));
        if (Object.entries(clues).every(([i, code]) => !answer.includes(+i) && bearings(n, answer, +i) === code)) result.push(answer);
        return;
      }
      if (random && visited > 4000) return;
      let required = 0, unavailable = 0;
      const space = n - r;
      for (let x = 0; x < n; x++) {
        if (!left[x]) unavailable |= 1 << x;
        if (left[x] > Math.ceil(space / 2)) return;
        if (left[x] > Math.floor(space / 2)) required |= 1 << x;
        if (x && left[x - 1] + left[x] > Math.ceil(space / 2)) return;
      }
      if (codes) {
        for (let a = 0; a < areas.length; a++) if (areas[a] && last[a] < r * n) return;
      }
      for (const row of random ? Vy.shuffle(candidates, random) : candidates) {
        if ((row.bits & unavailable) || (row.bits & required) !== required) continue;
        let ok = true;
        for (const x of row.cols) {
          left[x]--;
          if (codes && (--areas[codes[r * n + x]] < 0 || clues[r * n + x])) ok = false;
        }
        path.push(row);
        if (ok) visit(r + 1, row.after);
        path.pop();
        for (const x of row.cols) {
          left[x]++;
          if (codes) areas[codes[r * n + x]]++;
        }
        if (result.length >= (random ? 1 : 2)) return;
      }
    }
    visit(0, rows(n, quota));
    return result;
  }

  function bearings(n, answer, i) {
    const distance = [Infinity, Infinity, Infinity, Infinity];
    for (const a of answer) {
      const dx = a % n - i % n, dy = Math.floor(a / n) - Math.floor(i / n);
      if (dx && dy) continue;
      const d = dx ? dx > 0 ? 1 : 3 : dy > 0 ? 2 : 0;
      distance[d] = Math.min(distance[d], Math.abs(dx || dy));
    }
    return distance.map((v, d) => v === Math.min(...distance) ? d : '').join('');
  }

  function grow(n, quota, areaQuota, seed) {
    const random = Vy.rng(seed);
    const [answer] = search(n, quota, random, null, areaQuota);
    if (!answer) return null;
    const cells = Array(n * n).fill(-1);
    const free = new Set(Vy.shuffle(answer, random));
    const neighbours = i => [i - 1, i + 1, i - n, i + n].filter(j => cells[j] === -1 && Math.abs(i % n - j % n) <= 1);
    // Join nearby animals with shortest free paths, then grow the connected regions.
    let id = 0;
    while (free.size) {
      const first = free.values().next().value;
      free.delete(first);
      cells[first] = id;
      for (let k = 1; k < areaQuota; k++) {
        const queue = cells.flatMap((v, i) => v === id ? [i] : []);
        const parent = new Map();
        let end;
        for (const i of queue) {
          if (free.has(i)) { end = i; break; }
          for (const j of Vy.shuffle(neighbours(i), random)) {
            if (parent.has(j)) continue;
            parent.set(j, i);
            queue.push(j);
          }
        }
        if (end === undefined) return null;
        free.delete(end);
        while (parent.has(end)) { cells[end] = id; end = parent.get(end); }
      }
      id++;
    }
    const weights = Array.from({ length: id }, () => random() < 0.5 ? 0.14 : 1);
    const edges = [];
    function expand(i) {
      for (const j of neighbours(i)) edges.push([j, cells[i]]);
    }
    cells.forEach((v, i) => { if (v !== -1) expand(i); });
    let fuel = 20000;
    while (edges.length) {
      if (!--fuel) return null;
      const k = Math.floor(random() * edges.length);
      const [j, a] = edges[k];
      if (cells[j] === -1 && random() > weights[a]) continue;
      edges[k] = edges[edges.length - 1];
      edges.pop();
      if (cells[j] !== -1) continue;
      cells[j] = a;
      expand(j);
    }
    const labels = [...new Set(cells)];
    return { map: cells.map(a => String.fromCharCode(65 + labels.indexOf(a))).join(''), answer };
  }



  const sizes = { duo: [10, 2, 2], small: [10, 2, 1], compass: [10, 2, 2], trio: [14, 3, 3] };

  function puzzle(mode, seed) {
    const [n, q, k] = sizes[mode];
    const board = grow(n, q, k, seed);
    if (!board) return null;
    const { map, answer } = board;
    if (mode !== 'compass') return { map };
    const clues = {};
    const blanks = Array.from(map, (_, i) => i).filter(i => !answer.includes(i));
    for (const i of Vy.shuffle(blanks, Vy.rng(seed + 444)).slice(0, 6 + seed % 6)) {
      clues[i] = bearings(n, answer, i);
    }
    if (!Object.values(clues).some(code => code.length > 1)) return null;
    return { map, clues };
  }

  function measure(mode, board, advanced = false, state = Array(board.map.length).fill(0)) {
    const logic = CappyFamily(mode, board);

    let steps = 0, comparisons = 0, largest = 0, combined = 0;
    for (let move; (move = logic.step(state, advanced));) {
      if (!move.targets.length || move.targets.some(i => state[i])) return null;
      if (move.groups) combined++;
      const width = move.choices?.length ?? move.distances.length;
      if (width > 1) comparisons++;
      largest = Math.max(largest, width);
      steps++;
      for (const i of move.targets) state[i] = move.value;
    }
    if (logic.inspect(state).remaining?.length !== 0) return null;
    return { steps, comparisons, largest, combined, score: steps + 3 * comparisons };
  }
  return { grow, search, bearings, puzzle, measure, sizes };
})();
