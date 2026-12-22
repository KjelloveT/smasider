/* Éi bakgrunnskø for nye brett, med straks-avbrot i brukargrensesnittet. */
(function (global, Sudoku) {
  'use strict';

  const worker = new Worker('js/worker.js');
  let serial = 0;
  let active = null;
  let unavailable = false;

  function finish(type, total) {
    const job = active;
    active = null;
    job?.done(type, total ?? job.total);
  }

  worker.addEventListener('message', ({ data }) => {
    if (active?.id !== data.id) return;
    if (data.type === 'puzzle') {
      active.total = data.index;
      active.receive(data.puzzle, data.index);
    }
    if (data.type === 'done') finish('done', data.total);
  });
  worker.addEventListener('error', () => {
    unavailable = true;
    finish('error');
  });

  function start({ variant, level, amount, hideOperation = false, excluded = [], receive, done }) {
    if (active) return false;
    if (unavailable) {
      queueMicrotask(() => done('error', 0));
      return true;
    }
    active = { id: ++serial, receive, done, total: 0 };
    worker.postMessage({
      type: 'generate', id: active.id, variant, level, amount, hideOperation, excluded, seed: global.Vy.newSeed()
    });
    return true;
  }

  function cancel() {
    if (!active) return;
    worker.postMessage({ type: 'cancel', id: active.id });
    finish('cancel');
  }

  Sudoku.jobs = { start, cancel, busy: () => Boolean(active) };
})(globalThis, globalThis.Sudoku);
