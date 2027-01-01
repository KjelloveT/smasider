// Each board keeps its own marks and up to 50 undo snapshots, including restarts.
globalThis.CappySession = function (store, n, number, mode = 'classic', clues = {}) {
  const key = (mode === 'classic' ? n : mode) + '-' + number;
  const size = n * n;
  const limit = 50;
  const empty = '0'.repeat(size);
  const valid = s => typeof s === 'string' && s.length === size && /^[012]+$/.test(s) && Object.keys(clues).every(i => s[i] === '0');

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
    // Keep the fixed bank intact while bounding new undo histories.
    if (key.includes('-daily-')) {
      for (const old of Object.keys(boards)) {
        if (old.includes('-daily-') && old.slice(-10) < key.slice(-10)) delete boards[old];
      }
    }
    delete boards[key];
    if (marks !== empty || history.length) boards[key] = { marks, history: history.slice() };
    const generated = Object.keys(boards).filter(k => k.includes('-v1-'));
    for (const k of generated.slice(0, -64)) delete boards[k];
    const { recent, vibration, lastFixed } = store.getGameState('cappydoku') || {};
    store.setGameState('cappydoku', { version: 1, boards, recent, vibration, lastFixed });
  }

  function change(next) {
    if (marks === next) return;
    history.push(marks);
    if (history.length > limit) history.shift();
    marks = next;
    save();
  }

  return {
    latest(prefix) {
      const boards = readBoards();
      return Object.keys(boards).reverse().find(k => k.startsWith(prefix) &&
        /^[1-9a-z][0-9a-z]{0,6}$/.test(k.slice(prefix.length)) &&
        typeof boards[k]?.marks === 'string' && boards[k].marks.length === size && /[12]/.test(boards[k].marks));
    },
    get state() { return Array.from(marks, Number); },
    countOtherWins(bank, start, length, total) {
      const boards = readBoards();
      let count = 0;
      for (let id = start; id < start + length; id++) {
        if (id === number) continue;
        const classic = mode === 'classic';
        const value = boards[(classic ? n : mode) + '-' + id]?.marks;
        if (typeof value !== 'string' || value.length !== size || !/^[012]+$/.test(value)) continue;
        if (value.split('1').length - 1 !== total) continue;
        const data = bank[id - 1];
        if (!classic && Object.keys(data.clues || {}).some(i => value[i] !== '0')) continue;
        const logic = classic ? CappyLogic(data) : CappyFamily(mode, data);
        if (logic.inspect(Array.from(value, Number)).remaining?.length === 0) count++;
      }
      return count;
    },
    get canUndo() { return history.length > 0; },
    play(i, value) {
      if (clues[i]) return;
      const next = +marks[i] === value ? 0 : value;
      change(marks.slice(0, i) + next + marks.slice(i + 1));
    },
    cross(indices) {
      change(Array.from(marks, (v, i) => v === '0' && !clues[i] && indices.has(i) ? '2' : v).join(''));
    },
    erase(indices) {
      change(Array.from(marks, (v, i) => !clues[i] && indices.has(i) ? '0' : v).join(''));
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
