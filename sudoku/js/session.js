/* Framgang for dagsoppgåver, fri øving og delte oppgåver på denne eininga. */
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
    if (context.type === 'daily' || context.type === 'mathDaily') {
      const days = context.type === 'daily' ? (data.days ||= {}) : (data.mathDays ||= {});
      // Keep independent 120-day histories for classic Sudoku and Mathdoku.
      delete days[context.key];
      days[context.key] = state;
      const keys = Object.keys(days);
      if (keys.length > 120) delete days[keys[0]];
    } else if (context.type === 'practice') data.practice = { puzzle, state };
    else if (context.type === 'shared') {
      const shared = data.shared ||= {};
      delete shared[context.key];
      shared[context.key] = { puzzle, state };
      const keys = Object.keys(shared);
      if (keys.length > 8) delete shared[keys[0]];
    } else return;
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
    day: key => read().days?.[key],
    mathDay: key => read().mathDays?.[key],
    practice: () => read().practice,
    shared(key) {
      const records = read().shared || {};
      return Object.hasOwn(records, key) ? records[key] : null;
    },
    latestShared: () => Object.keys(read().shared || {}).at(-1),
    remember, initialState
  };
})(globalThis.Sudoku);
