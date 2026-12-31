// Deterministic offline generator and independent row-by-row solution counter.
require('../../js/vyrdepil-util.js');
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

function search(n, quota, random, map, areaQuota, clues = {}) {
  const result = [], path = [], left = Array(n).fill(quota), areas = Array(n * quota / areaQuota).fill(areaQuota);
  const codes = map && Array.from(map, a => a.charCodeAt(0) - 65);
  const last = codes && areas.map((_, a) => codes.lastIndexOf(a));
  let visited = 0;
  function visit(r, candidates) {
    if (r === n) {
      const answer = path.flatMap((row, y) => row.cols.map(x => y * n + x));
      if (Object.entries(clues).every(([i, code]) => !answer.includes(+i) && bearings(n, answer, +i) === code)) result.push(answer);
      return;
    }
    if (random && ++visited > 4000) return;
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
  while (edges.length) {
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


require('../js/cappy-family.js');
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

function measure(mode, board, advanced = false) {
  const logic = CappyFamily(mode, board);
  const state = Array(board.map.length).fill(0);
  let steps = 0, comparisons = 0, largest = 0, combined = 0;
  for (let move; (move = logic.step(state, advanced));) {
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
module.exports = { grow, search, bearings, puzzle, measure, sizes };

// Lowest and highest 25 scores among the first 90 logically finished boards
// per variant with no deduction requiring more than 20 configurations.
// Four Compass seeds were replaced with equal scores so every puzzle needs arrows
// and no two variants share a map.
// Slots 51–75 require at least two combined-group steps after simpler logic
// stalls. Each comparison examines at most 36 pairs of local arrangements.
const seeds = {
  duo: [
    2013, 3414, 4017, 1674, 4506, 3767, 3993, 4577, 2018, 4065, 520, 828, 1745, 4044, 4062, 499, 2929, 3524, 3813, 4417, 4234, 1566, 2447, 4264, 2757,
    1898, 4139, 1362, 3704, 1330, 3806, 4496, 1920, 2003, 3450, 4101, 1561, 256, 1081, 2242, 2216, 2425, 4000, 1967, 179, 476, 2753, 3646, 2846, 3834,
    35, 754, 4580, 1784, 334, 3740, 1406, 3332, 105, 67, 1400, 239, 4978, 1184, 3278, 1632, 2465, 3333, 3658, 2680, 3039, 4473, 353, 3935, 56,
  ],
  trio: [
    2684, 15015, 1905, 4455, 5494, 6274, 8834, 1836, 15078, 2647, 6349, 14532, 2636, 7519, 13901, 6014, 2007, 9322, 15033, 15597, 17123, 1268, 4390, 9427, 4066,
    11802, 16019, 2335, 8404, 14413, 12344, 10686, 8485, 5177, 6377, 13298, 15850, 9949, 12357, 9425, 20, 10774, 11543, 14672, 9464, 11497, 4653, 9307, 18640, 10144,
    10751, 13736, 13140, 3173, 6577, 3463, 72, 10571, 13939, 5706, 7064, 3693, 4436, 12676, 4954, 13460, 1192, 1089, 3295, 10849, 7583, 6208, 6243, 7105, 10807,
  ],
  small: [
    355, 74, 77, 127, 139, 163, 173, 247, 248, 276, 277, 293, 310, 343, 356, 361, 366, 374, 385, 407, 55, 79, 89, 140, 230,
    434, 322, 363, 244, 418, 63, 291, 453, 90, 400, 111, 391, 432, 2, 188, 45, 184, 364, 72, 155, 337, 7, 353, 398, 57,
    1021, 2530, 2666, 1083, 2920, 1667, 2696, 2917, 1604, 787, 2671, 1658, 2538, 1029, 1360, 519, 2842, 1212, 2173, 84, 2594, 2158, 265, 678, 223,
  ],
  compass: [
    177, 237, 11, 230, 25, 429, 120, 149, 8, 492, 94, 154, 16, 138, 193, 232, 7, 125, 62, 88, 148, 150, 163, 178, 424,
    164, 243, 117, 135, 238, 140, 2, 97, 106, 155, 181, 233, 153, 208, 121, 5, 23, 133, 167, 221, 295, 202, 99, 58, 123,
    2387, 3594, 4739, 12333, 4651, 3219, 12632, 10652, 12380, 1884, 5569, 1171, 11147, 10597, 7957, 8373, 4701, 8889, 2670, 11205, 13146, 620, 12874, 2365, 6678,
  ],
};
module.exports.seeds = seeds;
if (require.main === module) {
  const bank = {};
  for (const [mode, list] of Object.entries(seeds)) {
    bank[mode] = list.map((seed, i) => {
      const b = puzzle(mode, seed);
      const [n, q, k] = sizes[mode];
      const grade = measure(mode, b, i >= 50);
      if (!grade || (i >= 50 && grade.combined < 2) || search(n, q, null, b.map, k, b.clues).length !== 1) throw Error(mode + seed);
      return b;
    });
    console.log(mode, list.length);
  }
  const lines = Object.entries(bank).map(([mode, list]) =>
    '  ' + mode + ': [\n' + list.map(b => '    ' + JSON.stringify(b)).join(',\n') + '\n  ]');
  require('node:fs').writeFileSync(__dirname + '/../js/cappy-family-bank.js',
    '// Generated by verktoy/cappy-family.cjs. Order is part of the link format.\nglobalThis.CappyFamilyBank = {\n' +
    lines.join(',\n') + '\n};\n');
}
