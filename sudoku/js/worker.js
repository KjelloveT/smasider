/* Lokal oppgåveproduksjon. Gje nettlesaren høve til å avbryte mellom freistnadene. */
'use strict';

importScripts('../../js/vyrdepil-util.js', 'puzzles.js', 'constraints.js',
  'search.js', 'logic.js', 'patterns.js', 'generate.js');

let job = null;

function work(current) {
  if (job !== current) return;
  const seed = Math.floor(current.random() * 0x7fffffff);
  const extreme = current.level === 'extreme';
  const largeMath = current.variant === 'math9';
  const smallMath = current.variant === 'math4';
  const puzzle = Sudoku.generate(current.variant, current.level, seed, {
    attempts: extreme && !largeMath ? 5 : 3, excluded: current.excluded, hideOperation: current.hideOperation
  });
  if (puzzle) {
    current.excluded.add(Sudoku.puzzles.fingerprint(puzzle));
    current.index++;
    current.misses = 0;
    postMessage({ id: current.id, type: 'puzzle', puzzle, index: current.index });
  } else current.misses++;

  const missLimit = extreme ? (largeMath ? 60 : smallMath ? 700 : 200) : smallMath ? 24 : 12;
  if (current.index === current.amount || current.misses >= missLimit) {
    postMessage({ id: current.id, type: 'done', total: current.index });
    job = null;
    return;
  }
  setTimeout(() => work(current), 0);
}

self.addEventListener('message', ({ data }) => {
  if (data.type === 'cancel') {
    if (job?.id === data.id) job = null;
    return;
  }
  if (data.type !== 'generate') return;
  job = { ...data, random: Vy.rng(data.seed), index: 0, misses: 0, excluded: new Set(data.excluded) };
  const current = job;
  setTimeout(() => work(current), 0);
});
