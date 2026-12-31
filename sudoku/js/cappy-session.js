// Each board keeps its own marks and up to 50 undo snapshots, including restarts.
globalThis.CappySession = function (store, n, number) {
  const key = n + '-' + number;
  const size = n * n;
  const limit = 50;
  const empty = '0'.repeat(size);
  const valid = s => typeof s === 'string' && s.length === size && /^[012]+$/.test(s);

  function readBoards() {
    const data = store.getGameState('cappydoku');
    return data?.version === 1 && data.boards && typeof data.boards === 'object' &&
      !Array.isArray(data.boards) ? data.boards : {};
  }

  const saved = readBoards()[key];
  let marks = valid(saved?.marks) ? saved.marks : empty;
  const history = valid(saved?.marks) && Array.isArray(saved.history) &&
    saved.history.length <= limit && saved.history.every(valid) ? saved.history.slice() : [];

  function save() {
    // Read again so a change to another board in another tab is kept.
    const boards = readBoards();
    if (marks === empty && !history.length) delete boards[key];
    else boards[key] = { marks, history: history.slice() };
    store.setGameState('cappydoku', { version: 1, boards });
  }

  function change(next) {
    if (marks === next) return;
    history.push(marks);
    if (history.length > limit) history.shift();
    marks = next;
    save();
  }

  return {
    get state() { return Array.from(marks, Number); },
    get canUndo() { return history.length > 0; },
    play(i, value) {
      const next = +marks[i] === value ? 0 : value;
      change(marks.slice(0, i) + next + marks.slice(i + 1));
    },
    cross(indices) {
      change(Array.from(marks, (v, i) => v === '0' && indices.has(i) ? '2' : v).join(''));
    },
    restart() { change(empty); },
    undo() {
      if (!history.length) return;
      const previous = history.pop();
      const i = Array.from(marks).findIndex((v, i) => v !== previous[i]);
      marks = previous;
      save();
      return i;
    }
  };
};
