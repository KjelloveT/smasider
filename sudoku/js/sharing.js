/* Delingsdialog og avbroten opning av ei oppgåve frå ei lenkje. */
(function (global, Sudoku) {
  'use strict';

  function connect(dialog) {
    const { openModal, closeModal, bindOverlayClose } = global.Vy;
    const field = dialog.querySelector('[data-share-link]');
    const status = dialog.querySelector('[data-share-copy-status]');
    bindOverlayClose(dialog);
    dialog.querySelector('[data-share-close]').addEventListener('click', () => closeModal(dialog));
    dialog.querySelector('[data-share-copy]').addEventListener('click', async () => {
      try {
        await global.navigator.clipboard.writeText(field.value);
        status.textContent = 'Lenkja er kopiert.';
      } catch {
        field.focus();
        field.select();
        status.textContent = 'Lenkja er merkt. Kopier henne frå feltet.';
      }
    });
    return puzzle => {
      const hash = puzzle.code || Sudoku.share.encode(puzzle);
      if (!hash) return false;
      const link = new URL(global.location.pathname, global.location.origin);
      link.hash = hash;
      field.value = puzzle.code ? Sudoku.cappy.link(puzzle.code) : link.href;
      status.textContent = '';
      openModal(dialog);
      return true;
    };
  }

  function receive(hash, signal) {
    if (!Sudoku.share.decode(hash) || signal.aborted) return Promise.resolve(null);
    return new Promise(resolve => {
      let worker;
      try {
        worker = new Worker('js/share-worker.js');
      } catch {
        resolve(null);
        return;
      }
      const abort = () => finish(null);
      const timeout = setTimeout(abort, 3500);
      function finish(puzzle) {
        clearTimeout(timeout);
        signal.removeEventListener('abort', abort);
        worker.terminate();
        resolve(puzzle);
      }
      signal.addEventListener('abort', abort, { once: true });
      worker.addEventListener('message', ({ data }) => finish(data), { once: true });
      worker.addEventListener('error', abort, { once: true });
      worker.postMessage(hash);
    });
  }

  Sudoku.sharing = { connect, receive };
})(globalThis, globalThis.Sudoku);
