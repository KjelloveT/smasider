(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const board = $('board');
  const colors = ['#ffe09b', '#b3dfec', '#ffc1ae', '#c5e5a5', '#ddc5f2', '#91dac9', '#f8bbd4'];
  const tools = document.querySelectorAll('[data-tool]');
  const sessions = new Map();
  let n, number, logic, state, moves, cells, hint;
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

  function openBoard() {
    const match = /^#([567])-(\d{1,3})$/.exec(location.hash);
    n = match ? +match[1] : 5;
    number = +match?.[2] || 1;
    if (number > CappyBank[n].length) number = 1;
    $('level').value = n;
    const map = CappyBank[n][number - 1];
    logic = CappyLogic(map);
    if (!sessions.has(map)) sessions.set(map, { state: Array(map.length).fill(0), moves: [] });
    ({ state, moves } = sessions.get(map));
    board.style.setProperty('--n', n);
    cells = Array.from(map, (area, i) => {
      const cell = tile(map, n, i, 'button');
      cell.dataset.letter = String.fromCharCode(65 + +area);
      cell.tabIndex = i ? -1 : 0;
      cell.onclick = () => play(i, tool);
      cell.oncontextmenu = e => { e.preventDefault(); play(i, 2); };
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
    moves.push([i, state[i]]);
    state[i] = state[i] === value ? 0 : value;
    render();
  }

  function render() {
    hint = null;
    $('link').hidden = true;
    $('hint').textContent = 'Hint';
    $('undo').disabled = !moves.length;
    const count = state.filter(v => v === 1).length;
    const { conflict, reason, remaining } = logic.inspect(state);
    const won = !conflict && count === n;
    $('progress').textContent = 'Brett ' + number + ' · ' + count + ' av ' + n + ' kapybaraar';
    $('hint').disabled = !!conflict || won;
    $('message').textContent = conflict ? 'To kapybaraar er i konflikt (' + reason + ').'
      : won ? 'Du greidde det! Alle har fått kvar sin plass.'
      : !remaining[0].options.length ? 'Ingen ledig plass i ' + remaining[0].name + '. Sjå over trekka dine.'
      : moves.length ? '' : 'Vel Kapy eller Kryss og trykk på ei rute.';
    cells.forEach((cell, i) => {
      cell.classList.remove('source', 'target');
      cell.classList.toggle('cap', state[i] === 1);
      cell.classList.toggle('bad', !!conflict?.includes(i));
      cell.textContent = state[i] === 2 ? '×' : '';
      cell.setAttribute('aria-label', logic.position(i) + ', område ' + cell.dataset.letter + ', ' +
        ['tom', 'kapybara', 'kryss'][state[i]] + (conflict?.includes(i) ? ', konflikt' : ''));
    });
  }

  // Replay proven deductions only. A speculative mark must never become a premise.
  function nextHint() {
    const proof = state.map(() => 0);
    const { open } = logic.inspect(state);
    for (let move; (move = logic.step(proof));) {
      const targets = move.targets.filter(i => move.value === 1 ? state[i] !== 1 : state[i] === 1 || open.includes(i));
      if (targets.length) return { ...move, targets };
      for (const i of move.targets) proof[i] = move.value;
    }
  }

  $('hint').onclick = () => {
    if (!hint) {
      hint = nextHint();
      if (!hint) return;
      for (const i of hint.options) cells[i].classList.add('source');
      $('message').textContent = 'Sjå på ' + hint.name + '. ' + (hint.value === 1
        ? 'Berre éi rute står att. Kvar må dyret stå?'
        : 'Kva ruter blir sperra same kva for ei av dei stipla rutene du vel?');
      $('hint').textContent = 'Vis steg';
    } else {
      const { targets, value, name } = hint;
      for (const i of targets) cells[i].classList.add('target');
      const positions = targets.map(i => 'R' + (Math.floor(i / n) + 1) + 'K' + (i % n + 1));
      $('message').textContent = value === 1
        ? 'Einaste moglege plass i ' + name + ' er ' + logic.position(targets[0]) + '.'
        : 'Uansett kva du vel i ' + name + ', blir dei innramma rutene sperra. Set kryss her (' +
          positions.join(', ') + ').';
      $('hint').textContent = 'Hint';
      hint = null;
    }
  };
  tools.forEach(button => button.onclick = () => {
    tool = +button.dataset.tool;
    tools.forEach(b => b.setAttribute('aria-pressed', b === button));
  });
  $('undo').onclick = () => {
    const [i, old] = moves.pop();
    state[i] = old;
    render();
    select(i);
  };
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && moves.length) {
      e.preventDefault();
      $('undo').click();
    }
  });
  $('level').onchange = () => location.hash = $('level').value + '-1';
  $('next').onclick = () => location.hash = n + '-' + (number % CappyBank[n].length + 1);
  $('print').onclick = () => window.print();
  $('share').onclick = async () => {
    const url = new URL(location.href);
    url.hash = n + '-' + number;
    try {
      await navigator.clipboard.writeText(url.href);
      $('message').textContent = 'Lenkja til det tomme brettet er kopiert.';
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
