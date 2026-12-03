(function (global) {
  'use strict';

  const { el } = Vy;

  function mount(container, example) {
    let stop = () => {};

    function start() {
      stop();
      const task = el('div', 'du-task');
      task.dataset.kind = example.kind;
      const message = el('p', 'du-message');
      message.setAttribute('role', 'status');
      const state = { draft: null, elapsed: 0 };
      let animation;
      let open = true;
      stop = () => {
        open = false;
        clearInterval(animation);
      };
      const control = DagensTasks.mount(example, task, {
        state,
        edit(draft, _added, feedback) {
          if (!open) return;
          state.draft = draft;
          if (feedback !== undefined) message.textContent = feedback;
        },
        finish(outcome, feedback) {
          if (!open) return;
          stop();
          task.replaceChildren();
          if (example.kind === 'kims' && outcome === 'correct') {
            task.append(DagensPuzzles.memoryBoard(example, true).grid);
          }
          message.textContent = feedback;
          const restart = el('button', 'vp-button vp-button--tool', 'Prøv dømet på nytt');
          restart.type = 'button';
          restart.addEventListener('click', start);
          container.append(restart);
          restart.focus({ preventScroll: true });
        }
      });
      task.inert = true;
      container.replaceChildren(task, message);
      Promise.resolve(control.ready).then(() => {
        if (!open) return;
        task.inert = false;
        if (control.tick) {
          const started = performance.now();
          animation = setInterval(() => {
            state.elapsed = performance.now() - started;
            if (control.tick(state.elapsed)) clearInterval(animation);
          }, 125);
        }
      }, () => {
        if (open) message.textContent = 'Dømet kunne ikkje lastast. Lukk det og prøv att.';
      });
    }

    start();
    return () => stop();
  }

  global.DagensExample = { mount };
})(globalThis);
