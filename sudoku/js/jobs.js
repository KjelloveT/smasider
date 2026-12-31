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
    if (active?.id) finish('error');
  });

  // Reuse the bounded game worker. Each batch yields back to the UI, and a
  // stalled worker or a run of empty batches ends with the completed subset.
  function cappyBatch(job) {
    const { variant, level, amount, excluded, receive, replay, fixed, seed } = job;
    const before = job.total;
    let batch;
    function end(type) {
      if (job !== active || batch !== job.worker) return;
      clearTimeout(job.timer);
      batch?.terminate();
      job.worker = null;
      job.empty = before === job.total ? job.empty + 1 : 0;
      if (type === 'done' && job.total < amount && !fixed && !replay && job.empty < 3) cappyBatch(job);
      else finish(type);
    }
    try {
      batch = job.worker = new Worker('js/cappy-worker.js');
      job.timer = setTimeout(() => end('error'), 8000);
      batch.onerror = () => end('error');
      batch.onmessage = ({ data }) => {
        if (job !== active || batch !== job.worker) return;
        if (data.done) return end('done');
        excluded.push(data.key);
        receive({ variant, level, ...data }, ++job.total);
      };
      batch.postMessage({ ...Sudoku.cappy.config(variant, level), worksheet: true, replay, fixed,
        seed: seed || global.Vy.newSeed(), excluded, amount: amount - job.total });
    } catch {
      queueMicrotask(() => { if (active === job) finish('error'); });
    }
  }

  function start({ variant, level, amount, hideOperation = false, excluded = [], receive, done, replay, fixed, seed }) {
    if (active) return false;
    if (Sudoku.cappy?.variants[variant]) {
      active = { variant, level, amount, excluded, receive, done, replay, fixed, seed, empty: 0, total: 0 };
      cappyBatch(active);
      return true;
    }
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
    if (active.worker) {
      clearTimeout(active.timer);
      active.worker.terminate();
    } else worker.postMessage({ type: 'cancel', id: active.id });
    finish('cancel');
  }

  Sudoku.jobs = { start, cancel, busy: () => Boolean(active) };
})(globalThis, globalThis.Sudoku);
