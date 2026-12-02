/* Tastaturnavigasjon, namn på ruter og HTML-laget over brettstrekane. */
(function (global, Sudoku) {
  'use strict';
  const { el } = global.Vy;
  const { digits } = Sudoku.constraints;
  const { makeLayout, symbol, label } = Sudoku.puzzles;
  const directions = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

  function readClues(puzzle, layout) {
    const lookup = Array.from(layout.active, () => []);
    const add = (cell, message) => lookup[cell].push(message);
    for (const clue of puzzle.clues) {
      clue.cells.forEach((cell, index) => {
        if (clue.type === 'cage') add(cell, 'Bur ' + Sudoku.draw.cageLabel(clue, puzzle.variant));
        if (clue.type === 'arrow') add(cell, index === 0 ? 'Pilsirkel' : 'Rute ' + index + ' langs pila');
        if (clue.type === 'thermo') add(cell, index === 0 ? 'Termometerkule' : 'Rute ' + (index + 1) + ' på termometeret');
        if (clue.type === 'dot') {
          const other = clue.cells[1 - index];
          add(cell, (clue.color === 'white' ? 'Kvit prikk' : 'Svart prikk') + ' mot rad '
            + (Math.floor(other / layout.width) + 1) + ', kolonne ' + (other % layout.width + 1));
        }
        if (clue.type === 'sandwich') add(cell, (clue.direction === 'row' ? 'Radsum ' : 'Kolonnesum ') + clue.total);
      });
    }
    if (puzzle.variant === 'diagonal' || puzzle.variant === 'jigsaw') {
      const type = puzzle.variant === 'diagonal' ? 'diagonal' : 'region';
      layout.groups.filter(group => group.type === type).forEach((group, index) => {
        for (const cell of group.cells) add(cell, (type === 'region' ? 'Område ' : 'Diagonal ') + (index + 1));
      });
    }
    return lookup;
  }

  function connect(host, puzzle, onSelect, onKey) {
    const layout = makeLayout(puzzle.variant, puzzle.regions);
    const clues = readClues(puzzle, layout);
    const labels = Sudoku.draw.labelCells(puzzle);
    const active = new Map();
    let art;
    const grid = el('div', 'sdk-grid');
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', label(puzzle));
    host.replaceChildren(grid);
    let view;

    function setFocus(focus = -1) {
      view = Sudoku.draw.frame(puzzle, focus);
      const nextArt = Sudoku.draw.render(puzzle, { values: null, focus });
      nextArt.classList.add('sdk-board-ink');
      if (art) art.replaceWith(nextArt);
      else host.prepend(nextArt);
      art = nextArt;
      host.style.setProperty('--span', view.extent);
      grid.setAttribute('aria-rowcount', view.span);
      grid.setAttribute('aria-colcount', view.span);
      active.clear();
      const rows = [];
      for (let y = view.y; y < view.y + view.span; y++) {
        const row = el('div', 'sdk-grid-row');
        row.setAttribute('role', 'row');
        row.setAttribute('aria-rowindex', y - view.y + 1);
        row.style.setProperty('--row', y - view.top);
        row.style.setProperty('--start', view.x - view.left);
        row.style.setProperty('--columns', view.span);
        for (let x = view.x; x < view.x + view.span; x++) {
          const cell = y * layout.width + x;
          if (!layout.active[cell]) continue;
          const button = el('button', 'sdk-cell' + (labels.has(cell) ? ' sdk-cell--label' : ''));
          button.type = 'button';
          button.setAttribute('role', 'gridcell');
          button.setAttribute('aria-colindex', x - view.x + 1);
          button.dataset.cell = cell;
          button.tabIndex = -1;
          button.style.gridColumnStart = x - view.x + 1;
          const value = el('span', 'sdk-cell-value');
          const notes = el('span', 'sdk-cell-notes');
          value.setAttribute('aria-hidden', 'true');
          notes.setAttribute('aria-hidden', 'true');
          button.append(value, notes);
          button.addEventListener('click', () => onSelect(cell));
          button.addEventListener('keydown', event => {
            const move = directions[event.key];
            if (move) {
              event.preventDefault();
              let nextX = x + move[0];
              let nextY = y + move[1];
              while (nextX >= view.x && nextY >= view.y && nextX < view.x + view.span && nextY < view.y + view.span) {
                const next = nextY * layout.width + nextX;
                if (active.has(next)) {
                  onSelect(next);
                  focusCell(next);
                  break;
                }
                nextX += move[0];
                nextY += move[1];
              }
            } else onKey(event, cell);
          });
          active.set(cell, { button, value, notes, lastNotes: -1 });
          row.append(button);
        }
        if (row.childElementCount) rows.push(row);
      }
      grid.replaceChildren(...rows);
    }

    function focusCell(cell) {
      active.get(cell)?.button.focus({ preventScroll: true });
    }

    function update(state, { selected, related = [], errors = [], hint = [] }) {
      const relatedCells = new Set(related);
      const errorCells = new Set(errors);
      const hintCells = new Set(hint);
      const paints = new Map();
      const markColors = ['#fffdf5', '#ffe7ab', '#c9e7f3', '#d7ebc6'];
      for (const [cell, parts] of active) {
        const { button, value, notes } = parts;
        const given = puzzle.givens[cell];
        const placed = state.values[cell];
        const mask = placed ? 0 : state.notes[cell];
        const mark = state.marks[cell];
        const chosen = selected === cell;
        const x = cell % layout.width;
        const y = Math.floor(cell / layout.width);
        button.classList.toggle('sdk-cell--given', Boolean(given));
        button.classList.toggle('sdk-cell--chosen', chosen);
        if (cell === selected || relatedCells.has(cell)) {
          paints.set(cell, cell === selected ? '#f9eccb' : '#edf2e9');
        }
        if (mark) paints.set(cell, markColors[mark]);
        button.classList.toggle('sdk-cell--error', errorCells.has(cell));
        button.classList.toggle('sdk-cell--hint', hintCells.has(cell));
        button.dataset.mark = mark || '';
        button.tabIndex = chosen ? 0 : -1;
        button.setAttribute('aria-selected', chosen);
        button.setAttribute('aria-readonly', Boolean(given));
        value.textContent = symbol(placed);
        if (mask !== parts.lastNotes) {
          parts.lastNotes = mask;
          const tags = digits(mask).map(digit => el('span', '', symbol(digit)));
          notes.replaceChildren(...tags);
        }
        const description = ['Rad ' + (y - view.y + 1), 'kolonne ' + (x - view.x + 1),
          placed ? (given ? 'starttal ' : 'tal ') + symbol(placed) : 'tom',
          ...clues[cell]];
        if (mask) description.push('notat ' + digits(mask).map(symbol).join(', '));
        if (mark) description.push('markering ' + mark);
        if (errorCells.has(cell)) description.push('sjekk denne ruta');
        button.setAttribute('aria-label', description.join(', '));
      }
      Sudoku.draw.highlight(art, layout.width, paints);
    }

    setFocus();
    return { setFocus, update, focusCell, has: cell => active.has(cell), first: () => active.keys().next().value };
  }

  Sudoku.board = { connect };
})(globalThis, globalThis.Sudoku);
