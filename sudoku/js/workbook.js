/* Set saman, vel og eksporter oppgåver frå fleire variantar og nivå. */
(function (global, Sudoku) {
  'use strict';

  const { el, downloadBlob } = global.Vy;
  const { fingerprint, variants, label, levelLabel } = Sudoku.puzzles;

  function connect(root, output, share) {
    const get = selector => root.querySelector(selector);
    const form = get('form');
    const settings = Sudoku.settings.connect(form, true);
    const list = get('.sdk-work-list');
    const overview = get('.sdk-work-overview');
    const masterCheck = get('[data-work-select-all]');
    const ruleChoices = get('.sdk-rule-choices');
    const rulesNote = get('.sdk-rules-note');
    const status = get('.sdk-work-status');
    const add = get('[data-work-add]');
    const stop = get('[data-work-stop]');
    const exportZip = get('[data-work-zip]');
    const openPreview = get('[data-work-preview]');
    const perPage = get('[data-work-per-page]');
    const answerKey = get('[data-work-answers]');
    const pages = output.querySelector('.sdk-pages');
    const rules = new Set();
    const workbook = [];
    let nextId = 0;
    let generating = false;
    let zipping = false;

    const chosen = () => workbook.flatMap((item, index) =>
      item.selected ? [{ puzzle: item.puzzle, number: index + 1 }] : []);
    const describe = puzzle => puzzle.code ? Sudoku.cappy.describe(puzzle) + ' #' + puzzle.code : label(puzzle) + ' · ' + levelLabel(puzzle);

    function focusRow(item, action) {
      list.querySelector('[data-entry="' + item.id + '"] [data-row="' + action + '"]:enabled')?.focus();
    }

    function previewOff() {
      output.hidden = true;
      pages.replaceChildren();
    }

    function selections() {
      const selected = chosen();
      rulesNote.hidden = !Sudoku.print.includeBasics(selected, rules);
      masterCheck.checked = selected.length > 0 && selected.length === workbook.length;
      masterCheck.indeterminate = selected.length > 0 && selected.length < workbook.length;
      overview.textContent = selected.length + ' av ' + workbook.length + ' valde';
      masterCheck.disabled = workbook.length === 0;
      exportZip.disabled = !selected.length || zipping;
      openPreview.disabled = !selected.length;
      const familyNames = new Map(selected.map(({ puzzle }) => {
        const item = variants[puzzle.variant] || Sudoku.cappy.variants[puzzle.variant];
        return [item.family, item.name];
      }));
      ruleChoices.replaceChildren(...[...familyNames].map(([family, name]) => {
        const field = el('label', 'vp-choice');
        const check = el('input');
        check.type = 'checkbox';
        check.checked = rules.has(family);
        check.addEventListener('change', () => {
          if (check.checked) rules.add(family);
          else rules.delete(family);
          rulesNote.hidden = !Sudoku.print.includeBasics(chosen(), rules);
          previewOff();
        });
        field.append(check, el('span', '', name));
        return field;
      }));
      get('.sdk-work-rules').hidden = !selected.length;
    }

    function rowButton(item, text, action, handler, disabled = false) {
      const button = el('button', 'vp-button vp-button--compact vp-button--quiet', text);
      button.type = 'button';
      button.dataset.row = action;
      button.setAttribute('aria-label', text + ' – ' + describe(item.puzzle));
      button.disabled = disabled;
      button.addEventListener('click', handler);
      return button;
    }

    function move(item, offset) {
      const index = workbook.indexOf(item);
      const other = index + offset;
      [workbook[index], workbook[other]] = [workbook[other], workbook[index]];
      render();
      focusRow(item, offset < 0 && other > 0 ? 'up' : offset > 0 && other < workbook.length - 1 ? 'down' : 'select');
    }

    function render() {
      list.replaceChildren(...workbook.map((item, index) => {
        const row = el('li', 'sdk-work-item');
        row.dataset.entry = item.id;
        const choice = el('label', 'vp-choice');
        const check = el('input');
        check.type = 'checkbox';
        check.checked = item.selected;
        check.dataset.row = 'select';
        check.addEventListener('change', () => {
          item.selected = check.checked;
          selections();
          previewOff();
        });
        choice.append(check, el('span', '', (index + 1) + '. ' + describe(item.puzzle)));
        const actions = el('div', 'sdk-actions');
        actions.append(
          rowButton(item, 'Opp', 'up', () => move(item, -1), index === 0),
          rowButton(item, 'Ned', 'down', () => move(item, 1), index + 1 === workbook.length),
          rowButton(item, 'Byt', 'replace', () => generate(1, item), generating),
          rowButton(item, 'Del', 'share', () => {
            if (!share(item.puzzle)) status.textContent = 'Denne oppgåva kan ikkje delast.';
          }),
          rowButton(item, 'PNG', 'png', () => Sudoku.exports.png(item.puzzle)
            .then(blob => downloadBlob(blob, Sudoku.exports.filename(item.puzzle, workbook.indexOf(item) + 1)))
            .catch(() => { status.textContent = 'Biletet kunne ikkje lagast. Prøv att.'; })),
          rowButton(item, 'Fjern', 'remove', () => {
            workbook.splice(workbook.indexOf(item), 1);
            render();
            const next = workbook[Math.min(index, workbook.length - 1)];
            if (next) focusRow(next, 'select');
            else add.focus();
          }, generating)
        );
        row.append(choice, actions);
        return row;
      }));
      selections();
      previewOff();
    }

    function setGenerating(active) {
      generating = active;
      add.disabled = active;
      stop.hidden = !active;
    }

    function generate(amount, replacement, source) {
      const config = source || replacement?.puzzle || settings.get();
      const kicked = Sudoku.jobs.start({
        ...source, variant: config.variant, level: config.level, hideOperation: config.hideOperation, amount,
        excluded: workbook.map(item => item.puzzle.key || fingerprint(item.puzzle)),
        receive(puzzle, index) {
          if (replacement) replacement.puzzle = puzzle;
          else workbook.push({ id: ++nextId, puzzle, selected: true });
          status.textContent = 'Laga ' + index + ' av ' + amount + '.';
          if (!puzzle.code || index === 1 || index % 5 === 0) render();
        },
        done(type, total) {
          const focusedStop = document.activeElement === stop;
          setGenerating(false);
          if (source && !total && type !== 'cancel') status.textContent = 'Fekk ikkje opna brettet. Last sida på nytt for å prøve att.';
          else if (type === 'cancel') status.textContent = 'Stansa etter ' + total + ' av ' + amount + ' oppgåver.';
          else if (total < amount) status.textContent = 'Laga ' + total + ' av ' + amount + '. Prøv att for fleire.';
          else status.textContent = replacement ? 'Oppgåva er bytt ut.' : 'Laga ' + total + (total === 1 ? ' oppgåve.' : ' oppgåver.');
          render();
          if (focusedStop) add.focus();
        }
      });
      if (kicked) {
        setGenerating(true);
        status.textContent = 'Lagar oppgåver …';
        render();
      } else status.textContent = 'Det blir allereie laga ei oppgåve. Prøv att om litt.';
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      generate(Number(form.elements.amount.value));
    });
    stop.addEventListener('click', Sudoku.jobs.cancel);
    masterCheck.addEventListener('change', () => {
      workbook.forEach(item => { item.selected = masterCheck.checked; });
      render();
    });
    answerKey.addEventListener('change', previewOff);
    exportZip.addEventListener('click', async () => {
      const entries = chosen();
      if (!entries.length || zipping) return;
      zipping = true;
      exportZip.disabled = true;
      let ready = 0;
      status.textContent = 'Lagar bilete …';
      try {
        const blob = await Sudoku.exports.zip(entries, {
          rules: new Set(rules),
          answerKey: answerKey.checked,
          progress(completed, total) {
            ready = completed;
            status.textContent = 'Laga ' + ready + ' av ' + total + ' bilete.';
          }
        });
        downloadBlob(blob, 'sudoku-oppgaver.zip');
        status.textContent = 'ZIP-fila med ' + ready + ' bilete er klar.';
      } catch {
        status.textContent = 'ZIP-fila kunne ikkje lagast. Prøv att.';
      } finally {
        zipping = false;
        exportZip.disabled = !chosen().length;
      }
    });
    function showPages() {
      pages.replaceChildren(...Sudoku.print.sheets(chosen(), rules, answerKey.checked, Number(perPage.value)));
    }

    perPage.addEventListener('change', () => {
      if (!output.hidden) showPages();
    });
    openPreview.addEventListener('click', () => {
      if (!chosen().length) return;
      showPages();
      output.hidden = false;
      output.querySelector('[data-print-now]').focus();
    });
    output.querySelector('[data-print-close]').addEventListener('click', () => {
      previewOff();
      openPreview.focus();
    });
    output.querySelector('[data-print-now]').addEventListener('click', () => global.print());
    render();
    function importBoard(source) {
      settings.set(source.variant, String(source.level));
      generate(1, null, source);
    }
    return { closePreview: previewOff, importBoard };
  }

  Sudoku.workbook = { connect };
})(globalThis, globalThis.Sudoku);
