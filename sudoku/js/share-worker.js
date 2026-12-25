/* Prøv eintydigheit frå delingsspora utan å blokkere spelet. */
'use strict';

importScripts('puzzles.js', 'constraints.js', 'search.js', 'share.js');

self.addEventListener('message', ({ data }) => {
  const puzzle = Sudoku.share.decode(data);
  if (!puzzle) {
    postMessage(null);
    return;
  }
  const { count, aborted, solution } = Sudoku.search.solve(Sudoku.constraints.makeModel(puzzle),
    puzzle.givens, { nodeLimit: 10000, timeLimit: 1800 });
  postMessage(!aborted && count === 1 ? { ...puzzle, solution } : null);
});
