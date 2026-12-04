(function (global) {
  'use strict';

  const { el } = Vy;

  function checkButton(label, onClick) {
    const button = el('button', 'vp-button vp-button--primary', label);
    button.type = 'button';
    DagensTiles.bindTap(button, onClick);
    return button;
  }

  function fillExpression(form, values) {
    let index = 0;
    return form.map(token => token === null ? values[index++] : token).join(' ');
  }

  function expressionView(form, makeNumber) {
    const expression = el('div', 'du-expression');
    expression.setAttribute('role', 'group');
    expression.setAttribute('aria-label', 'Rekneuttrykk');
    let index = 0;
    for (const token of form) expression.append(token === null ? makeNumber(index++) : el('span', 'du-operation', token));
    return expression;
  }

  function talsmia(task, host, api) {
    const slots = [];
    const expression = expressionView(task.form, () => {
      const button = DagensTiles.slot('Talplass ' + (slots.length + 1));
      slots.push(button);
      return button;
    });
    const tray = el('div', 'du-tray');
    tray.setAttribute('aria-label', 'Talbrikker');
    tray.setAttribute('role', 'group');
    let values = api.state.draft || slots.map(() => -1);
    const check = checkButton('Svar', () => {
      const numbers = values.map(index => task.tiles[index]);
      const shown = fillExpression(task.form, numbers);
      const math = shown.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
      const evaluation = Game.parseAndEvaluate(math, task.tiles);
      const number = evaluation.valid ? evaluation.value : null;
      const cost = DagensRound.numberPenalty(task.target, number);
      api.finish(cost ? 'wrong' : 'correct', '', cost, { numbers, value: number });
    });
    check.disabled = values.includes(-1);
    host.append(el('p', 'du-prompt', 'Måltal ' + task.target), expression, tray, check);
    DagensTiles.controls(task.tiles.map(number => [String(number), 'Talbrikke ' + number]), slots, tray, values, next => {
      values = next;
      check.disabled = values.includes(-1);
      api.edit(values, 0, '');
    });
    return { hint: () => DagensRound.nextHint(api.state, 'talsmia', task.used.flatMap((number, index) =>
      task.tiles[values[index]] === number ? [] : [[index, 'Prøv ' + number + ' på talplass ' + (index + 1) + '.']])) };
  }

  const positionLabel = (index, columns) => 'Rad ' + (Math.floor(index / columns) + 1) + ', kolonne ' + (index % columns + 1);

  function memoryBoard(task, solved = false) {
    const grid = el('div', 'du-memory-grid');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', solved ? 'Rett plassering i Kims leik' : 'Kims leik, tre gonger tre ruter');
    const slots = [];
    const covers = [];
    task.board.forEach(([icon, name], index) => {
      const square = el('div', 'du-memory-square');
      const cover = el('span', 'du-memory-cover', icon);
      cover.setAttribute('role', 'img');
      cover.setAttribute('aria-label', positionLabel(index, 3) + ', ' + name);
      square.append(cover);
      if (task.hidden.includes(index)) {
        if (solved) {
          cover.dataset.mark = 'correct';
          cover.setAttribute('aria-label', positionLabel(index, 3) + ', ' + name + ', rett plassert');
        } else {
          const slot = DagensTiles.slot(positionLabel(index, 3));
          square.append(slot);
          covers.push(cover);
          slots.push(slot);
        }
      }
      grid.append(square);
    });
    return { grid, slots, covers };
  }

  function kims(task, host, api) {
    const { grid, slots, covers } = memoryBoard(task);
    const counter = el('p', 'du-memory-count');
    const tray = el('div', 'du-tray du-memory-tray');
    tray.setAttribute('role', 'group');
    tray.setAttribute('aria-label', 'Emojiar å velje mellom');
    const classify = (tile, index) => tile < 0 ? null
      : task.tiles[tile]?.[0] === task.board[task.hidden[index]][0] ? 'correct' : 'wrong';
    let values = api.state.draft || slots.map(() => -1);
    host.append(counter, grid, tray);

    function finishIfSolved() {
      if (!values.every((tile, index) => classify(tile, index) === 'correct')) return false;
      api.finish('correct', '');
      return true;
    }

    function paintHints() {
      slots.forEach((slot, index) => slot.toggleAttribute('data-hinted',
        !!api.state.hints?.includes('kims:' + index) && classify(values[index], index) !== 'correct'));
    }

    DagensTiles.controls(task.tiles, slots, tray, values, (next, index) => {
      values = next;
      if (finishIfSolved()) return;
      const mark = classify(next[index], index);
      const cost = mark === 'wrong' ? DagensRound.KIMS_MISS : 0;
      const message = cost ? 'Galen plassering.' : mark === 'correct' ? 'Rett plassert.' : '';
      api.edit(values, cost, message);
      paintHints();
    }, classify);

    let studying;
    function tick(elapsed) {
      const remaining = Math.max(0, Math.ceil((DagensRound.STUDY_MS - elapsed) / 1000));
      const preview = remaining > 0;
      if (studying !== preview) {
        covers.forEach(cover => { cover.hidden = !preview; });
        [...slots, tray].forEach(node => { node.hidden = preview; });
        studying = preview;
      }
      const text = preview ? 'Sjå og hugs · ' + remaining + ' s' : 'Kva for tre emojiar manglar?';
      if (counter.textContent !== text) counter.textContent = text;
      return !preview;
    }
    tick(api.state.elapsed);
    paintHints();
    return {
      tick,
      resume: () => {
        if (!studying) finishIfSolved();
      },
      hint: () => {
        const hint = DagensRound.nextHint(api.state, 'kims', task.hidden.flatMap((cell, index) =>
          classify(values[index], index) === 'correct' ? [] : [[index, positionLabel(cell, 3) + ' skal ha ' + task.board[cell][1] + '.']]));
        return hint && { ...hint, reveal: paintHints };
      }
    };
  }

  function sudoku(task, host, api) {
    const board = el('div', 'sdk-board du-math-board');
    const pad = el('div', 'du-tray du-number-pad');
    const values = api.state.draft?.values || task.givens.slice();
    let selected = api.state.draft?.selected ?? task.givens.indexOf(0);
    let errors = [];
    const empty = task.givens.map(() => 0);
    const control = Sudoku.board.connect(board, task, choose);
    const check = checkButton('Sjekk brettet', () => {
      errors = values.flatMap((value, index) => value !== task.solution[index] ? [index] : []);
      if (!errors.length) api.finish('correct', '');
      else {
        api.edit({ values, selected }, DagensRound.RETRY, 'Sjå over dei markerte rutene.');
        paint();
      }
    });
    const padButtons = [1, 2, 3, 4, 0].map(number => {
      const button = el('button', 'vp-button vp-button--tool', number ? String(number) : 'Tøm ruta');
      button.type = 'button';
      DagensTiles.bindTap(button, () => setValue(number));
      pad.append(button);
      return button;
    });

    function paint() {
      const hint = values.flatMap((value, index) => value !== task.solution[index] && api.state.hints?.includes('sudoku:' + index) ? [index] : []);
      control.update({ values, notes: empty, marks: empty }, { selected, errors, hint });
      check.disabled = values.includes(0);
      padButtons.forEach(button => { button.disabled = !!task.givens[selected]; });
    }

    function choose(cell) {
      selected = cell;
      api.edit({ values, selected });
      paint();
      control.focusCell(selected);
    }

    function setValue(number) {
      if (task.givens[selected]) return;
      values[selected] = number;
      errors = errors.filter(cell => cell !== selected);
      api.edit({ values, selected }, 0, '');
      paint();
      control.focusCell(selected);
    }

    const directions = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    board.addEventListener('keydown', event => {
      const direction = directions[event.key];
      if (direction) choose(control.neighbor(selected, direction));
      else if (/^[1-4]$/.test(event.key)) setValue(Number(event.key));
      else if (['Backspace', 'Delete', '0'].includes(event.key)) setValue(0);
      else return;
      event.preventDefault();
    });
    host.append(board, pad, check);
    paint();
    return {
      hint: () => {
        const hint = DagensRound.nextHint(api.state, 'sudoku', values.flatMap((value, index) => value === task.solution[index]
          ? [] : [[index, positionLabel(index, 4) + ', skal ha ' + task.solution[index] + '.']]));
        return hint && { ...hint, reveal: paint };
      }
    };
  }

  function sudokuGuide(example) {
    const cage = example.clues.find(clue => clue.type === 'cage' && clue.operation === '+' && clue.cells.length === 2
      && clue.cells.filter(cell => !example.givens[cell]).length === 1);
    if (!cage) return null;

    const target = cage.cells.find(cell => !example.givens[cell]);
    const placed = example.solution[target];
    const values = example.givens.slice();
    values[target] = placed;
    const board = Sudoku.draw.render(example, {
      values, emphasis: cage.cells, target, success: true, showSolution: true,
      caption: 'Eit 4 × 4-brett med eit framheva reknebur. Den grøne ruta er fylt inn.'
    });
    const guide = el('figure', 'vp-panel vp-panel--plain vp-panel--compact du-math-guide');
    const copy = el('figcaption');
    const label = Sudoku.draw.cageLabel(cage, example.variant);
    const equation = cage.cells.map(cell => values[cell]).join(' + ') + ' = ' + cage.total;
    copy.append(el('p', '', 'I buret merkt «' + label + '» set du inn ' + placed + '.'),
      el('strong', 'du-guide-equation', equation));
    guide.append(board, copy);
    return guide;
  }

  function review(task, result) {
    if (task.kind === 'kims') return memoryBoard(task, true).grid;
    if (task.kind === 'sudoku') {
      const rows = [0, 4, 8, 12].map(index => task.solution.slice(index, index + 4).join(', '));
      const board = Sudoku.draw.render(task, { values: task.solution, showSolution: true, caption: 'Fasit. ' + rows.map((row, index) => 'Rad ' + (index + 1) + ': ' + row).join('. ') });
      board.classList.add('du-review-board');
      return board;
    }
    const group = el('div', 'du-review-math');
    function show(numbers, value, label, mark) {
      const line = expressionView(task.form, index => el('span', 'du-letter du-result-number', String(numbers[index])));
      const total = el('strong', 'du-review-total', value === null ? 'Ugyldig' : String(value));
      total.dataset.mark = mark;
      line.append(el('span', 'du-operation', '='), total);
      group.append(el('p', 'du-review-label', label), line);
    }
    const attempt = result.detail;
    if (attempt?.numbers) show(attempt.numbers, attempt.value, 'Ditt svar', result.outcome === 'correct' ? 'correct' : 'wrong');
    if (!attempt?.numbers || result.outcome !== 'correct') show(task.used, task.target, 'Ei løysing', 'correct');
    return group;
  }

  global.DagensPuzzles = { talsmia, kims, sudoku, sudokuGuide, fillExpression, memoryBoard, review };
})(globalThis);
