/* Framgang for dagsoppgåver og den siste frie oppgåva på denne eininga. */
(function (Sudoku) {
  'use strict';

  const appId = 'sudoku';
  const version = 1;
  const store = VyrdepilStorage;

  function read() {
    const saved = store.getGameState(appId);
    return saved?.version === version ? saved : { version, days: {}, practice: null };
  }

  function remember(context, puzzle, state) {
    const data = read();
    if (context.type === 'daily') {
      // Object insertion order lets an older date move forward when played again.
      delete data.days[context.key];
      data.days[context.key] = state;
      const keys = Object.keys(data.days);
      if (keys.length > 120) delete data.days[keys[0]];
    } else if (context.type === 'practice') data.practice = { puzzle, state };
    else return;
    store.setGameState(appId, data);
  }

  function initialState(puzzle, saved) {
    const { givens } = puzzle;
    const size = Sudoku.puzzles.variants[puzzle.variant].size;
    const allowed = (1 << size) - 1;
    return {
      values: givens.map((given, cell) => given || (saved?.values?.[cell] >= 1 && saved.values[cell] <= size
        ? saved.values[cell] : 0)),
      notes: givens.map((given, cell) => given ? 0 : (saved?.notes?.[cell] || 0) & allowed),
      marks: givens.map((_, cell) => [1, 2, 3].includes(saved?.marks?.[cell]) ? saved.marks[cell] : 0)
    };
  }

  Sudoku.session = {
    day: key => read().days[key],
    practice: () => read().practice,
    remember, initialState
  };
})(globalThis.Sudoku);
