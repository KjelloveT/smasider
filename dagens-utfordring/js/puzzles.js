(function (global) {
  'use strict';

  const { el } = Vy;

  function checkButton(label, onClick) {
    const button = el('button', 'vp-button vp-button--primary', label);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
  }

  function fillExpression(form, values) {
    let index = 0;
    return form.map(token => token === null ? values[index++] : token).join(' ');
  }

  function talsmia(task, host, api) {
    const slots = [];
    const expression = el('div', 'du-expression');
    expression.setAttribute('role', 'group');
    expression.setAttribute('aria-label', 'Rekneuttrykk');
    for (const token of task.form) {
      if (token !== null) {
        expression.append(el('span', 'du-operation', token));
        continue;
      }
      const button = DagensTiles.slot('Talplass ' + (slots.length + 1));
      slots.push(button);
      expression.append(button);
    }
    const tray = el('div', 'du-tray');
    tray.setAttribute('aria-label', 'Talbrikker');
    tray.setAttribute('role', 'group');
    let values = api.state.draft || slots.map(() => -1);
    const check = checkButton('Svar', () => {
      const shown = fillExpression(task.form, values.map(index => task.tiles[index]));
      const math = shown.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
      const evaluation = Game.parseAndEvaluate(math, task.tiles);
      const number = evaluation.valid ? evaluation.value : null;
      const cost = DagensRound.numberPenalty(task.target, number);
      const solution = fillExpression(task.form, task.used) + ' = ' + task.target + '.';
      const response = number === null ? 'Uttrykket gjev ikkje eit gyldig svar.' : 'Uttrykket ditt gjev ' + number + '.';
      if (cost) api.finish('wrong', response + ' Ei løysing er ' + solution, cost);
      else api.finish('correct', 'Rett! ' + shown + ' = ' + task.target + '.');
    });
    check.disabled = values.includes(-1);
    host.append(el('p', 'du-prompt', 'Måltal ' + task.target), expression, tray, check);
    DagensTiles.controls(task.tiles.map(number => [String(number), 'Talbrikke ' + number]), slots, tray, values, next => {
      values = next;
      check.disabled = values.includes(-1);
      api.edit(values, 0, '');
    });
    return { hint: () => 'Eit uttrykk som treff målet, har ' + task.used[0] + ' på fyrste talplass.' };
  }

  const memoryPosition = index => 'Rad ' + (Math.floor(index / 3) + 1) + ', kolonne ' + (index % 3 + 1);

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
      cover.setAttribute('aria-label', memoryPosition(index) + ', ' + name);
      square.append(cover);
      if (task.hidden.includes(index)) {
        if (solved) {
          cover.dataset.mark = 'correct';
          cover.setAttribute('aria-label', memoryPosition(index) + ', ' + name + ', rett plassert');
        } else {
          const slot = DagensTiles.slot(memoryPosition(index));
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
      api.finish('correct', 'Alle tre emojiane er på rett plass.');
      return true;
    }

    DagensTiles.controls(task.tiles, slots, tray, values, (next, index) => {
      values = next;
      if (finishIfSolved()) return;
      const mark = classify(next[index], index);
      const cost = mark === 'wrong' ? DagensRound.KIMS_MISS : 0;
      const message = cost ? 'Galen plassering. +' + cost + ' sekund.' : mark === 'correct' ? 'Rett plassert.' : '';
      api.edit(values, cost, message);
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
    return {
      tick,
      resume: () => {
        if (!studying) finishIfSolved();
      },
      hint: () => {
        const index = values.findIndex((tile, i) => task.tiles[tile]?.[0] !== task.board[task.hidden[i]][0]);
        if (index < 0) return 'Alle brikkene ligg rett. Sjekk plasseringa.';
        const cell = task.hidden[index];
        return memoryPosition(cell) + ' skal ha ' + task.board[cell][1] + '.';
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
      if (!errors.length) api.finish('correct', 'Heile brettet er rett.');
      else {
        api.edit({ values, selected }, DagensRound.RETRY, 'Sjå over dei markerte rutene. +10 sekund.');
        paint();
      }
    });
    const padButtons = [1, 2, 3, 4, 0].map(number => {
      const button = el('button', 'vp-button vp-button--tool', number ? String(number) : 'Tøm ruta');
      button.type = 'button';
      button.addEventListener('click', () => setValue(number));
      pad.append(button);
      return button;
    });

    function paint() {
      control.update({ values, notes: empty, marks: empty }, { selected, errors });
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
        const index = values.findIndex((value, i) => value !== task.solution[i]);
        if (index < 0) return 'Alle tala står rett. Sjekk brettet.';
        return 'Rad ' + (Math.floor(index / 4) + 1) + ', kolonne ' + (index % 4 + 1) + ', skal ha ' + task.solution[index] + '.';
      }
    };
  }

  global.DagensPuzzles = { talsmia, kims, sudoku, fillExpression, memoryBoard };
})(globalThis);
