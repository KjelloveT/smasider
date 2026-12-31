(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const board = $('board');
  const colors = ['#ffe09b', '#b3dfec', '#ffc1ae', '#c5e5a5', '#ddc5f2', '#91dac9', '#f8bbd4', '#c1c9fa'];
  const tools = document.querySelectorAll('[data-tool]');
  let session;
  let n, number, logic, state, cells, hint;
  let tool = 1;

  function tile(map, size, i, tag) {
    const cell = Vy.el(tag, 'cell');
    cell.style.setProperty('--area', colors[map[i]]);
    if (i >= size && map[i] !== map[i - size]) cell.classList.add('top');
    if (i % size && map[i] !== map[i - 1]) cell.classList.add('left');
    return cell;
  }

  const examples = [
    ['001011222', 0, [1, 3], 'Éin i kvart farga område. Bokstaven er lik i heile området.'],
    ['012012012', 4, [3, 5], 'Éin i kvar rad, frå venstre til høgre.'],
    ['000111222', 4, [1, 7], 'Éin i kvar kolonne, ovanfrå og ned.'],
    ['001011222', 4, [0, 1, 2, 3, 5, 6, 7, 8], 'Ingen naboar. Alle åtte rutene rundt dyret er sperra.']
  ];
  examples.forEach(([map, cap, crosses, text], k) => {
    const mini = Vy.el('div', 'mini');
    mini.setAttribute('aria-hidden', 'true');
    Array.from(map, (area, i) => {
      const cell = tile(map, 3, i, 'span');
      if (i === cap) cell.classList.add('cap');
      else if (crosses.includes(i)) cell.textContent = '×';
      if (!k && i !== cap) cell.dataset.letter = String.fromCharCode(65 + +area);
      mini.append(cell);
    });
    const rule = Vy.el('div', 'rule');
    rule.append(mini, text);
    $('examples').append(rule);
  });

  function select(i) {
    for (const cell of cells) cell.tabIndex = -1;
    cells[i].tabIndex = 0;
    cells[i].focus({ preventScroll: true });
  }

  const clearStroke = CappyDrag(board, () => tool === 2, i => {
    if (!state[i]) cells[i].textContent = '×';
  }, (visited, first) => {
    if (visited.size === 1) return play(first, 2);
    session.cross(visited);
    render();
    select(first);
  }, render);

  function openBoard() {
    clearStroke();
    const match = /^#([5678])-(\d{1,3})$/.exec(location.hash);
    n = match ? +match[1] : 5;
    number = +match?.[2] || 1;
    if (number > CappyBank[n].length) number = 1;
    $('level').value = n;
    const map = CappyBank[n][number - 1];
    logic = CappyLogic(map);
    session = CappySession(VyrdepilStorage, n, number);
    board.style.setProperty('--n', n);
    cells = Array.from(map, (area, i) => {
      const cell = tile(map, n, i, 'button');
      cell.dataset.letter = String.fromCharCode(65 + +area);
      cell.tabIndex = i ? -1 : 0;
      // Pointer capture sends the release click to the board. Keep keyboard clicks.
      cell.onclick = e => {
        if (!e.detail || tool !== 2) play(i, tool);
      };
      cell.onkeydown = e => {
        const shift = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
        if (shift) {
          e.preventDefault();
          if (cells[i + shift] && (Math.abs(shift) === n || Math.floor((i + shift) / n) === Math.floor(i / n))) select(i + shift);
        } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          const value = { k: 1, x: 2, delete: 0, backspace: 0 }[e.key.toLowerCase()];
          if (value !== undefined) { e.preventDefault(); play(i, value); }
        }
      };
      return cell;
    });
    board.replaceChildren(...cells);
    render();
  }

  function play(i, value) {
    select(i);
    if (!value && !state[i]) return;
    session.play(i, value);
    render();
  }

  function render() {
    clearStroke();
    state = session.state;
    $('pair').hidden = true;
    $('why').hidden = true;
    $('why').open = false;
    $('restart').disabled = !state.some(Boolean);
    hint = null;
    $('link').hidden = true;
    $('hint').textContent = 'Hint';
    $('undo').disabled = !session.canUndo;
    const count = state.filter(v => v === 1).length;
    const { conflict, reason, remaining } = logic.inspect(state);
    const won = !conflict && count === n;
    $('progress').textContent = 'Brett ' + number + ' · ' + count + ' av ' + n + ' kapybaraar';
    $('hint').disabled = !!conflict || won;
    $('message').textContent = conflict ? 'To kapybaraar er i konflikt (' + reason + ').'
      : won ? 'Du greidde det! Alle har fått kvar sin plass.'
      : !remaining[0].options.length ? 'Ingen ledig plass i ' + remaining[0].name + '. Sjå over trekka dine.'
      : state.some(Boolean) ? '' : 'Trykk med Kapy, eller vel Kryss og dra over fleire ruter.';
    cells.forEach((cell, i) => {
      cell.classList.remove('source', 'target', 'partner', 'paired');
      cell.classList.toggle('cap', state[i] === 1);
      cell.classList.toggle('bad', !!conflict?.includes(i));
      cell.textContent = state[i] === 2 ? '×' : '';
      cell.setAttribute('aria-label', logic.position(i) + ', område ' + cell.dataset.letter + ', ' +
        ['tom', 'kapybara', 'kryss'][state[i]] + (conflict?.includes(i) ? ', konflikt' : ''));
    });
  }

  function coordinates(indices) {
    return indices.map(i => 'R' + (Math.floor(i / n) + 1) + 'K' + (i % n + 1)).join(', ');
  }

  function explain(hint) {
    $('why').hidden = !hint.reasons.length;
    $('reasons').replaceChildren();
    for (const { value, options, name, blocked, pairs } of hint.reasons) {
      const cause = pairs
        ? 'Kvart lovleg par i ' + name + ' (' + pairs.map(coordinates).join(' / ') + ')'
        : value === 1
        ? 'Kapybaraen i ' + coordinates(options)
        : 'Kvart av dei moglege vala i ' + name + ' (' + coordinates(options) + ')';
      $('reasons').append(Vy.el('li', '', cause + ' sperrar ' + coordinates(blocked) + '.'));
    }
  }

  function showPair({ pairs, targets }, index) {
    const pair = pairs[index];
    const blocker = pair.find(i => logic.clash(i, targets[0]));
    cells.forEach((cell, i) => cell.classList.toggle('paired', pair.includes(i)));
    $('message').textContent = 'Par ' + (index + 1) + ' av ' + pairs.length + ' (ringar) – ' +
      coordinates(pair) + '. ' + coordinates([blocker]) + ' sperrar ' + coordinates([targets[0]]) +
      ' (' + logic.clash(blocker, targets[0]) + '). Alle lovlege par sperrar kvar rute med lilla ramme. Set kryss der.';
    $('pair').hidden = pairs.length === 1;
    $('pair').onclick = () => showPair({ pairs, targets }, (index + 1) % pairs.length);
  }

  $('hint').onclick = () => {
    if (!hint) {
      render();
      hint = logic.nextHint(state);
      if (!hint) return;
      explain(hint);
      for (const i of hint.options) cells[i].classList.add('source');
      if (hint.pairs) {
        const [a, b] = hint.groups;
        for (const i of b.options) cells[i].classList.replace('source', 'partner');
        $('message').textContent = 'Finn eitt dyr i ' + a.name + ' (stipla) og eitt i ' + b.name +
          ' (prikka). Hopp over par som deler rad, kolonne eller område, eller er naboar. Kva sperrar alle para som står att?';
      } else {
        $('message').textContent = 'Sjå på ' + hint.name + '. ' + (hint.value === 1
          ? 'Berre éi rute står att. Kvar må dyret stå?'
          : 'Kva ruter blir sperra same kva for ei av dei stipla rutene du vel?');
      }
      $('hint').textContent = 'Vis steg';
    } else {
      const { targets, value, name } = hint;
      for (const i of targets) cells[i].classList.add('target');
      if (hint.pairs) showPair(hint, 0);
      else {
        const example = hint.options.map(i => coordinates([i]) + ' (' + logic.clash(i, targets[0]) + ')');
        $('message').textContent = value === 1
          ? 'Einaste moglege plass i ' + name + ' er ' + logic.position(targets[0]) + '.'
          : 'Set kryss i rutene med heil lilla ramme. ' + coordinates([targets[0]]) +
            ' kolliderer med alle vala i ' + name + ' – ' + example.join(', ') + '.';
      }
      $('hint').textContent = 'Hint';
      hint = null;
    }
  };
  tools.forEach(button => button.onclick = () => {
    tool = +button.dataset.tool;
    board.classList.toggle('crossing', tool === 2);
    tools.forEach(b => b.setAttribute('aria-pressed', b === button));
  });
  $('restart').onclick = () => {
    session.restart();
    render();
    select(0);
    $('message').textContent = 'Brettet er tømt. Angre hentar trekka tilbake.';
  };
  $('undo').onclick = () => {
    const i = session.undo();
    render();
    if (i >= 0) select(i);
  };
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && session.canUndo) {
      e.preventDefault();
      $('undo').click();
    }
  });
  $('level').onchange = () => location.hash = $('level').value + '-1';
  $('next').onclick = () => location.hash = n + '-' + (number % CappyBank[n].length + 1);
  $('print').onclick = () => window.print();
  $('share').onclick = async () => {
    const url = new URL(location.href);
    url.search = '';
    url.hash = n + '-' + number;
    try {
      await navigator.clipboard.writeText(url.href);
      $('message').textContent = 'Brettlenkja er kopiert utan trekka dine.';
    } catch {
      $('link').hidden = false;
      $('link').value = url.href;
      $('link').select();
    }
  };
  window.addEventListener('hashchange', openBoard);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('../dagens-cache.js').catch(() => {});
  }
  openBoard();
})();
