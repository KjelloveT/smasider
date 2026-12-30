/* Digital løysing, eigne notat og markeringsfargar, med reversible trekk. */
(function (global, Sudoku) {
  'use strict';

  const { el, downloadBlob } = global.Vy;
  const { levelLabel, symbol, symbols, label } = Sudoku.puzzles;
  const { bit, digits, makeModel } = Sudoku.constraints;
  const directions = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0]
  };
  const groupNames = { row: 'raden', column: 'kolonnen', box: 'boksen', region: 'området', diagonal: 'diagonalen' };
  const clueNames = {
    cage: 'Tala i buret må gje resultatet som står i hjørnet.',
    thermo: 'Tala må stige frå kula langs termometeret.',
    arrow: 'Summen langs pila må bli talet i sirkelen.',
    dot: 'Kvit prikk tyder nabotal. Svart prikk tyder dobling.',
    sandwich: 'Tala mellom 1 og 9 må gje summen som står utanfor brettet.'
  };

  function connect(root, share) {
    const get = selector => root.querySelector(selector);
    const playingArea = get('.sdk-play-layout');
    const host = get('.sdk-board');
    const toolbar = get('.sdk-play-toolbar');
    const keypad = get('.sdk-keypad');
    const focus = get('[data-board-focus]');
    const focusField = focus.closest('.vp-field');
    const status = get('.sdk-play-status');
    const hintList = get('.sdk-hint-steps');
    const complete = get('.sdk-play-complete');
    const useHint = get('[data-play="use-hint"]');
    const notesButton = get('[data-play="notes"]');
    const undoButton = get('[data-play="undo"]');
    const redoButton = get('[data-play="redo"]');
    let puzzle, context, model, board, state, selected, answer, undo, redo;
    let noteMode = false;
    let errors = [];
    let highlight = [];
    let suggestion = null;
    let celebrated = false;

    function resetFeedback() {
      errors = [];
      highlight = [];
      suggestion = null;
      status.textContent = '';
      hintList.replaceChildren();
      useHint.hidden = true;
    }

    function render() {
      const related = model.peers[selected] || [];
      board.update(state, { selected, related, errors, hint: highlight });
      notesButton.setAttribute('aria-pressed', noteMode);
      undoButton.disabled = !undo.length;
      redoButton.disabled = !redo.length;
      for (const mark of toolbar.querySelectorAll('[data-mark]')) {
        mark.setAttribute('aria-pressed', Number(mark.dataset.mark) === state.marks[selected]);
      }
    }

    function save(move, direction) {
      if (context.onChange) context.onChange(state);
      else {
        const latest = context.type === 'daily' ? Sudoku.session.day(context.key)
          : context.type === 'mathDaily' ? Sudoku.session.mathDay(context.date) : null;
        if (latest) {
          state = Sudoku.session.initialState(puzzle, latest);
          for (const [field, value] of Object.entries(move[direction])) state[field][move.cell] = value;
        }
        Sudoku.session.remember(context, puzzle, state);
      }
      if (context.dailyId) {
        const hasMove = state.values.some((value, cell) => value && !puzzle.givens[cell]) || state.notes.some(Boolean);
        if (hasMove) DagensSamling.store(context.dailyId, context.date, 'started');
      }
    }

    function finished(animate = true, played = false) {
      if (model.cells.some(cell => !state.values[cell])) {
        if (celebrated) complete.replaceChildren();
        celebrated = false;
        return;
      }
      const wrong = Sudoku.search.conflicts(model, state.values);
      if (played && context.dailyId && !wrong.size) {
        DagensSamling.store(context.dailyId, context.date, 'solved', null, DagensSamling.attemptScore(context.dailyId, context.date));
      }
      if (wrong.size) {
        if (celebrated) complete.replaceChildren();
        celebrated = false;
        status.textContent = 'Brettet er fylt. Bruk «Sjekk brettet» for å finne rutene du bør sjå på.';
      } else if (!celebrated) {
        celebrated = true;
        complete.replaceChildren(Sudoku.celebration.make('Godt jobba! Du løyste heile brettet.', animate));
      }
    }

    function select(cell) {
      selected = cell;
      render();
    }

    function update(move, direction) {
      selected = move.cell;
      for (const [field, value] of Object.entries(move[direction])) state[field][move.cell] = value;
      if (!board.has(selected) && puzzle.variant === 'samurai') {
        focus.value = '-1';
        board.setFocus();
      }
      resetFeedback();
      save(move, direction);
      if (move.before.values !== undefined) finished(true, true);
      else finished();
      render();
    }

    function change(cell, fields) {
      const before = Object.fromEntries(Object.keys(fields).map(key => [key, state[key][cell]]));
      if (Object.keys(fields).every(key => before[key] === fields[key])) return;
      const move = { cell, before, after: fields };
      undo.push(move);
      if (undo.length > 200) undo.shift();
      redo.length = 0;
      update(move, 'after');
    }

    function place(value, cell = selected) {
      if (puzzle.givens[cell]) {
        status.textContent = 'Dette talet høyrer til oppgåva.';
        return;
      }
      if (noteMode && value) {
        if (state.values[cell]) {
          status.textContent = 'Visk ut talet i ruta for å skrive eit notat.';
          return;
        }
        change(cell, { notes: state.notes[cell] ^ bit(value) });
      } else change(cell, value ? { values: value } : { values: 0, notes: 0 });
    }

    function stepBack() {
      const move = undo.pop();
      if (!move) return;
      redo.push(move);
      update(move, 'before');
    }

    function stepForward() {
      const move = redo.pop();
      if (!move) return;
      undo.push(move);
      update(move, 'after');
    }

    function readAnswer() {
      if (!answer) answer = Sudoku.search.solve(model, puzzle.givens).solution;
      return answer;
    }

    function wrongCells() {
      const solution = readAnswer();
      return solution ? model.cells.filter(cell => state.values[cell] && state.values[cell] !== solution[cell])
        : [...Sudoku.search.conflicts(model, state.values)];
    }

    function check() {
      resetFeedback();
      errors = wrongCells();
      if (errors.length && context.dailyId) DagensSamling.track(context.dailyId, context.date, 'error', state.values.join(','));
      status.textContent = errors.length === 1 ? 'Sjå ein gong til på den markerte ruta.'
        : errors.length > 1 ? 'Sjå ein gong til på dei ' + errors.length + ' markerte rutene.'
          : 'Alt du har fylt inn, stemmer så langt.';
      if (!errors.length) finished();
      render();
    }

    function describeStep(step) {
      if (step.kind === 'single') return 'Berre eitt tal får plass i den valde ruta.';
      if (step.kind === 'hidden') {
        return 'Denne ruta er den einaste i ' + groupNames[step.group.type]
          + ' med plass til ' + symbol(step.value) + '.';
      }
      if (step.kind === 'pair') return 'Dei to rutene har berre to moglege tal. Andre ruter i same gruppe kan stryke dei tala.';
      if (step.kind === 'intersection') return 'Eit tal er låst til rutene to grupper har felles. Stryk talet elles i den andre gruppa.';
      if (step.kind === 'crossCage') {
        const name = step.group.type === 'row' ? 'raden' : 'kolonnen';
        return 'Sjå på bura som kryssar ' + name + '. Stryk dei burkombinasjonane som gjer at eit tal må stå to gonger der.';
      }
      if (step.clue.type === 'cage' && puzzle.hideOperation) {
        if (puzzle.longSubtraction && step.clue.cells.length >= 3) {
          return 'Prøv pluss, gonging og minus. For minus trekkjer du summen av resten frå det største talet.';
        }
        return 'Samanlikn måltalet med alle rekneartane som passar til storleiken på buret.';
      }
      if (step.clue.type === 'cage' && step.clue.operation === '-' && step.clue.cells.length >= 3) {
        return 'Trekk summen av resten frå det største talet. Skilnaden skal vere måltalet i buret.';
      }
      return clueNames[step.clue.type];
    }

    function changesText(changes) {
      const coordinate = cell => 'rad ' + (Math.floor(cell / model.width) + 1) + ', kolonne ' + (cell % model.width + 1);
      const examples = changes.slice(0, 2).map(({ cell, mask }) => {
        return coordinate(cell) + ' kan ha ' + digits(mask).map(symbol).join(' / ');
      });
      return examples.join('. ') + '.';
    }

    function hint() {
      resetFeedback();
      errors = wrongCells();
      if (errors.length) {
        status.textContent = 'Sjekk dei markerte rutene før du held fram med eit hint.';
        render();
        return;
      }
      const report = Sudoku.logic.analyze(model, state.values, true);
      suggestion = report.steps.find(step => step.value) || null;
      const first = report.steps[0];
      if (first) {
        if (context.dailyId) DagensSamling.track(context.dailyId, context.date, 'hint', state.values.join(','));
        hintList.replaceChildren(...report.steps.map(step =>
          el('li', '', describeStep(step) + (step.changes ? ' ' + changesText(step.changes) : ''))));
      }
      if (!suggestion) {
        highlight = first?.focus || [];
        status.textContent = first ? 'Sjå på dei markerte rutene.'
          : report.status === 'solved' ? 'Brettet er ferdig løyst.' : 'Det neste steget er å sjå nærare på dei moglege tala.';
        render();
        return;
      }
      selected = suggestion.cell;
      if (!board.has(selected) && puzzle.variant === 'samurai') {
        const visible = model.boards.findIndex(part => {
          const dx = selected % model.width - part.x;
          const dy = Math.floor(selected / model.width) - part.y;
          return dx >= 0 && dx < 9 && dy >= 0 && dy < 9;
        });
        focus.value = visible;
        board.setFocus(visible);
      }
      highlight = [...new Set([...first.focus, ...suggestion.focus, suggestion.cell])];
      status.textContent = 'Sjå på dei markerte rutene.';
      useHint.hidden = false;
      render();
    }

    function onKey(event) {
      const target = event.target;
      if (!board || root.hidden || playingArea.hidden || event.defaultPrevented || event.isComposing || event.altKey
        || target?.isContentEditable || target?.closest?.('input, select, textarea, [role="textbox"], dialog[open]')
        || global.Vy.anyModalOpen()) return;
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) stepForward();
        else stepBack();
        board.focusCell(selected);
        return;
      }
      if (event.ctrlKey || event.metaKey) return;
      const move = directions[event.key.startsWith('Arrow') ? event.key : event.shiftKey ? '' : key];
      if (move) {
        event.preventDefault();
        select(board.neighbor(selected, move));
        board.focusCell(selected, false);
        return;
      }
      if (key === 'n' || (key === 'e' && !event.shiftKey)) {
        event.preventDefault();
        if (!event.repeat) {
          noteMode = !noteMode;
          render();
        }
        return;
      }
      const index = event.key.length === 1 ? symbols.indexOf(event.key.toUpperCase()) + 1 : 0;
      if (index && index <= model.size) {
        event.preventDefault();
        place(index);
      } else if (key === 'backspace' || key === 'delete' || key === '0' || key === 'q') {
        event.preventDefault();
        place(0);
      }
    }
    document.addEventListener('keydown', onKey);

    toolbar.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !puzzle) return;
      const action = button.dataset.play;
      if (button.dataset.mark) {
        const mark = Number(button.dataset.mark);
        change(selected, { marks: state.marks[selected] === mark ? 0 : mark });
      }
      if (action === 'notes') {
        noteMode = !noteMode;
        render();
      }
      if (action === 'erase') place(0);
      if (action === 'undo') stepBack();
      if (action === 'redo') stepForward();
      if (action === 'check') check();
      if (action === 'hint') hint();
      if (action === 'share' && !share(puzzle)) status.textContent = 'Denne oppgåva kan ikkje delast.';
      if (action === 'use-hint' && suggestion) {
        change(suggestion.cell, { values: suggestion.value });
        board.focusCell(selected);
      }
      if (action === 'png') {
        const current = puzzle;
        Sudoku.exports.png(current).then(blob => downloadBlob(blob, Sudoku.exports.filename(current)))
          .catch(() => { status.textContent = 'Biletet kunne ikkje lagast. Prøv att.'; });
      }
    });
    focus.addEventListener('change', () => {
      if (!board) return;
      board.setFocus(Number(focus.value));
      if (!board.has(selected)) selected = board.first();
      render();
    });

    function show(nextPuzzle, nextContext, saved) {
      puzzle = nextPuzzle;
      context = nextContext;
      model = makeModel(puzzle);
      answer = puzzle.solution || null;
      state = Sudoku.session.initialState(puzzle, saved);
      undo = [];
      redo = [];
      noteMode = false;
      celebrated = false;
      complete.replaceChildren();
      resetFeedback();
      root.hidden = false;
      playingArea.hidden = false;
      host.classList.toggle('sdk-board--wide', model.width > 9);
      get('[data-puzzle-title]').textContent = label(puzzle);
      get('[data-puzzle-level]').textContent = context.type === 'lesson' ? 'Fast øvingsbrett' : levelLabel(puzzle);
      get('[data-key-digits]').textContent = '1–' + Math.min(model.size, 9);
      get('[data-key-letters]').hidden = model.size <= 9;
      get('[data-puzzle-rule]').replaceChildren(Sudoku.guides.ruleList(Sudoku.guides.rulesForPuzzle(puzzle)));
      focusField.hidden = puzzle.variant !== 'samurai';
      focus.replaceChildren(Sudoku.settings.option('-1', 'Heile brettet'), ...model.boards.map((part, index) =>
        Sudoku.settings.option(String(index), part.name)));
      board = Sudoku.board.connect(host, puzzle, select);
      selected = model.cells.find(cell => !state.values[cell]) ?? board.first();
      const keys = [];
      for (let value = 1; value <= model.size; value++) {
        const button = el('button', 'vp-button vp-button--quiet sdk-number', symbol(value));
        button.type = 'button';
        button.addEventListener('click', () => place(value));
        keys.push(button);
      }
      keypad.replaceChildren(...keys);
      keypad.style.setProperty('--keys', model.size <= 9 ? model.size : 8);
      finished(false);
      render();
    }

    function noDailyPuzzle() {
      root.hidden = false;
      playingArea.hidden = true;
      get('[data-puzzle-title]').textContent = 'Dagens sudoku';
      get('[data-puzzle-level]').textContent = '';
      focusField.hidden = true;
    }

    return { show, noDailyPuzzle, hide: () => { root.hidden = true; } };
  }
  Sudoku.play = { connect };
})(globalThis, globalThis.Sudoku);
