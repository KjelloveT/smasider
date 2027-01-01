(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const daily = globalThis.DagensSamling;
  const launch = daily?.route('cappydoku');
  let dailyCode;
  if (launch) {
    daily.navigation(launch, $('hovudinnhald'));
    if (!launch.current) return;
    const size = [5, 5, 6, 6, 7, 7, 8][daily.info(launch.date).level];
    const ordinal = DagensCalendar.ordinal(launch.date);
    dailyCode = size + '-' + (1 + ordinal % CappyBank[size].length);
    for (const id of ['mode', 'level', 'next', 'share']) $(id).hidden = true;
    daily.store(launch.id, launch.date, 'started');
  }
  const board = $('board');
  const colors = ['#ffe09b', '#b3dfec', '#ffc1ae', '#c5e5a5', '#ddc5f2', '#91dac9', '#f8bbd4', '#c1c9fa',
    '#f7ae82', '#91c2f5', '#ede58a', '#d3d7bf', '#eba5df', '#b5f3dd',
    '#ffd7e3', '#a5c28b', '#f3d4a4', '#a6a5d8', '#84c2b7', '#ffd0f8'];
  const tools = document.querySelectorAll('[data-tool]');
  const levels = Array.from($('level').options);
  let session, mode, clues, total, levelSize;
  const variantKey = () => mode === 'classic' ? n : mode;
  let n, number, logic, state, cells, hint;
  const PAN = 3;
  let tool = 1, lastMarkTool = 1, complete = false;

  function tile(map, size, i, tag) {
    const cell = Vy.el(tag, 'cell');
    cell.style.setProperty('--area', colors[Number.isNaN(+map[i]) ? map.charCodeAt(i) - 65 : +map[i]]);
    if (i >= size && map[i] !== map[i - size]) cell.classList.add('top');
    if (i % size && map[i] !== map[i - 1]) cell.classList.add('left');
    return cell;
  }

  // An embedded browser can resize its view as its controls appear. Keep
  // the landscape scaled to the screen across height-only changes.
  let landscapeWidth;
  function sizeLandscape() {
    if (landscapeWidth === innerWidth) return;
    landscapeWidth = innerWidth;
    const height = matchMedia('(pointer: coarse)').matches ? Math.max(screen.height, innerHeight) : 0;
    document.body.style.setProperty('--cappy-screen-height', height + 'px');
  }
  sizeLandscape();
  window.addEventListener('resize', sizeLandscape);

  let touchId = null;
  function releaseTouch(event) {
    if (event.pointerId === touchId) touchId = null;
  }
  board.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.pointerType === 'touch') touchId = e.pointerId;
  }, true);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    window.addEventListener(name, releaseTouch);
  }
  function interrupt() {
    if (touchId === null) return;
    touchId = null;
    clearStroke();
    if (session) render();
  }
  window.addEventListener('blur', interrupt);
  window.addEventListener('pagehide', interrupt);
  document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });

  // Native touch events retain their initial target. Keep these listeners
  // off the rest of the page.
  function boardTouch(event) {
    if (event.cancelable) event.preventDefault();
  }
  for (const name of ['touchstart', 'touchmove']) {
    board.addEventListener(name, boardTouch, { capture: true, passive: false });
  }

  function select(i, reveal = false) {
    for (const cell of cells) cell.tabIndex = -1;
    cells[i].tabIndex = 0;
    // Touch updates the keyboard entry point without asking Android to reveal it.
    if (touchId !== null && !reveal) return;
    cells[i].focus({ preventScroll: true });
    if (reveal && $('viewport').classList.contains('zoomed')) cells[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function savePreference(name, value) {
    const data = VyrdepilStorage.getGameState('cappydoku');
    if (!data || data.version === 1) {
      VyrdepilStorage.setGameState('cappydoku', { version: 1, boards: {}, ...data, [name]: value });
    }
  }

  const vibration = $('vibration');
  let lastPulse = -Infinity;
  if (typeof navigator.vibrate === 'function') {
    vibration.parentElement.hidden = false;
    vibration.checked = VyrdepilStorage.getGameState('cappydoku')?.vibration !== false;
    vibration.onchange = () => savePreference('vibration', vibration.checked);
  }

  const strokeAction = () => tool === 0 ? 'erase' : tool === 2 ? 'cross' : null;
  const clearStroke = CappyDrag(board, strokeAction, (i, touch, erase) => {
    if (clues[i]) return;
    if (erase) {
      cells[i].classList.remove('cap', 'bad');
      cells[i].textContent = '';
      return;
    }
    if (state[i]) return;
    cells[i].textContent = '×';
    if (!touch || !vibration.checked || typeof navigator.vibrate !== 'function') return;
    const now = performance.now();
    if (now - lastPulse < 65) return;
    lastPulse = now;
    try { navigator.vibrate(10); } catch {}
  }, (visited, first, paintOnly, erase) => {
    if (erase) session.erase(visited);
    else if (!paintOnly && visited.size === 1) return play(first, 2);
    else session.cross(visited);
    render();
    select(first);
  }, render, () => tool === PAN ? $('viewport') : null, () => tool === 1 ? i => play(i, 1) : null);

  const queue = CappyQueue(VyrdepilStorage, (text, running) => {
    $('generation').textContent = text;
    $('generator').textContent = running ? 'Stopp' : 'Prøv att';
    $('generator').hidden = !running && text === 'Neste brett er klart';
  });
  $('generator').onclick = queue.toggle;
  window.addEventListener('pagehide', queue.stop);
  window.addEventListener('pageshow', e => { if (e.persisted) openBoard(); });

  $('retry').onclick = openBoard;
  const victory = $('victory');
  // A mobile browser may retarget the click after the winning pointerup
  // to the newly opened dialog, including its Next button. Only accept a
  // pointer click that started here. Keyboard / assistive clicks have detail 0.
  let pressedInVictory = false;
  victory.addEventListener('pointerdown', () => { pressedInVictory = true; }, true);
  victory.addEventListener('click', event => {
    if (event.detail && !pressedInVictory) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    pressedInVictory = false;
  }, true);
  Vy.bindOverlayClose(victory);
  $('look').onclick = () => Vy.closeModal(victory);
  $('again').onclick = () => {
    Vy.closeModal(victory);
    nextBoard();
  };

  function positionVictory() {
    if (!victory.open) return;
    const rect = $('viewport').getBoundingClientRect();
    const center = (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2;
    const fit = (value, max) => Math.max(8, Math.min(value, max - 8));
    victory.style.left = fit(rect.left + (rect.width - victory.offsetWidth) / 2, innerWidth - victory.offsetWidth) + 'px';
    victory.style.top = fit(center - victory.offsetHeight / 2, innerHeight - victory.offsetHeight) + 'px';
  }
  window.addEventListener('resize', positionVictory);
  window.addEventListener('scroll', positionVictory);
  document.body.addEventListener('scroll', positionVictory);

  function openBoard() {
    if (victory.open) Vy.closeModal(victory);
    $('retry').hidden = $('reserve').hidden = true;
    clearStroke();
    $('workbook').hidden = $('png').hidden = $('print').hidden = true;
    $('paper-code').textContent = '';
    const code = dailyCode || location.hash.slice(1);
    const fixed = /^([5678]|duo|trio|small|compass)-(\d{1,3})$/.exec(code);
    if (fixed && +fixed[2] > 0 && +fixed[2] <= (CappyBank[fixed[1]] || CappyFamilyBank[fixed[1]]).length) {
      display();
      return;
    }
    queue.stop();
    $('resume').hidden = true;
    $('viewport').hidden = true;
    document.querySelector('.tools').hidden = true;
    document.querySelector('.feedback').hidden = true;
    $('mode').disabled = $('level').disabled = true;
    $('next').disabled = $('zoom').disabled = $('restart').disabled = true;
    if (queue.load(code, (result, id, level) => {
      if (location.hash.slice(1) !== code) return;
      if (result) display(result);
      else invalid(id, level);
    })) return;

    // Replace this entry so Back/Forward and reload restore exactly this puzzle.
    queue.start('5', 0, result => {
      if (location.hash.slice(1) !== code) return;
      const chosen = result?.code || randomFixed();
      history.replaceState(history.state, '', '#' + chosen);
      display(result);
    });
  }

  function randomFixed() {
    const { boards: saved, lastFixed: previous } = VyrdepilStorage.getGameState('cappydoku') || {};
    const all = CappyBank[5].map((_, i) => '5-' + (i + 1));
    const fresh = all.filter(code => code !== previous && !saved?.[code]);
    const choices = fresh.length ? fresh : all.filter(code => code !== previous);
    const chosen = choices[Math.floor(Math.random() * choices.length)];
    savePreference('lastFixed', chosen);
    return chosen;
  }

  function showLevel(id, level) {
    const classic = !!CappyBank[id];
    const size = classic ? +id : Math.sqrt(CappyFamilyBank[id][0].map.length);
    $('mode').value = classic ? 'classic' : id;
    if (classic) $('level').replaceChildren(...levels);
    else $('level').replaceChildren(...['Lettare', 'Vanskeleg', 'Ekstrem'].map((label, i) =>
      new Option(size + '×' + size + ' · ' + label, 1 + i * 25)));
    $('level').value = classic ? id : 1 + 25 * level;
  }

  function invalid(id, level) {
    queue.stop();
    $('generator').hidden = true;
    $('retry').hidden = false;
    $('generation').textContent = 'Det delte brettet kunne ikkje opnast. Du kan prøve att eller velje ei anna oppgåve på same nivå.';
    showLevel(id, level);
    $('reserve').hidden = false;
    $('reserve').onclick = () => { location.hash = id + '-' + (1 + 25 * level); };
  }

  function display(result) {
    $('viewport').hidden = false;
    document.querySelector('.tools').hidden = false;
    document.querySelector('.feedback').hidden = false;
    $('mode').disabled = $('level').disabled = false;
    $('next').disabled = $('zoom').disabled = false;
    clearStroke();
    const match = /^#([5678]|duo|trio|small|compass)-(\d{1,3})$/.exec(dailyCode ? '#' + dailyCode : location.hash);
    const id = result?.code.split('-')[0] || match?.[1] || '5';
    mode = CappyBank[id] ? 'classic' : id;
    const classic = mode === 'classic';
    const bank = classic ? CappyBank[id] : CappyFamilyBank[id];
    number = +match?.[2] || 1;
    if (number > bank.length) number = 1;
    if (result) number = result.code.slice(id.length + 1);
    const level = classic ? 0 : result ? +number.split('-')[1] : Math.floor((number - 1) / 25);
    const data = result?.board || (classic ? { map: bank[number - 1] } : bank[number - 1]);
    const { map } = data;
    const code = id + '-' + number;
    const puzzle = { code, board: data };
    $('workbook').hidden = $('png').hidden = $('print').hidden = false;
    $('workbook').href = 'index.html#hefte-' + code;
    $('paper-code').textContent = Sudoku.cappy.address(code);
    $('png').onclick = async () => {
      try {
        Vy.downloadBlob(await Sudoku.exports.png(puzzle), Sudoku.exports.filename(puzzle));
      } catch {
        $('message').textContent = 'Biletet kunne ikkje lagast. Prøv att.';
      }
    };
    n = Math.sqrt(map.length);
    clues = data.clues || {};
    logic = classic ? CappyLogic(map) : CappyFamily(mode, data);
    total = n * (logic.quota || 1);
    session = CappySession(VyrdepilStorage, n, launch ? 'daily-' + launch.date : number, mode, clues);
    showLevel(id, level);
    if (!launch) queue.start(id, level);
    const last = session.latest(id + '-v1-' + level + '-');
    $('resume').hidden = !!launch || !last || last === code;
    $('resume').onclick = () => { if (last) location.hash = last; };
    levelSize = classic ? bank.length : 25;
    $('extremeHelp').hidden = !classic;
    $('familyHelp').hidden = classic;
    setZoom(false);
    $('hovudinnhald').classList.toggle('family', !classic);
    CappyGuide.draw(mode, tile);
    board.style.setProperty('--n', n);
    cells = Array.from(map, (area, i) => {
      const cell = tile(map, n, i, 'button');
      cell.dataset.letter = classic ? String.fromCharCode(65 + +area) : area;
      if (clues[i]) {
        cell.setAttribute('aria-disabled', 'true');
        cell.classList.add('arrow');
        for (const d of clues[i]) cell.append(Vy.el('span', 'dir-' + d, CappyGuide.arrows(d)));
      }
      cell.tabIndex = i ? -1 : 0;
      // Pointer capture sends the release click to the board. Keep keyboard clicks.
      cell.onclick = e => {
        if (tool !== PAN && !e.detail) play(i, tool);
      };
      cell.onkeydown = e => {
        const shift = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
        if (shift) {
          e.preventDefault();
          if (cells[i + shift] && (Math.abs(shift) === n || Math.floor((i + shift) / n) === Math.floor(i / n))) select(i + shift, true);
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
    if (clues[i] || (!value && !state[i])) return;
    const wasWon = complete;
    session.play(i, value);
    render();
    if (complete && !wasWon) {
      $('victory-text').textContent = 'Alle ' + total + ' kapybaraane er på rett plass.';
      pressedInVictory = false;
      Vy.openModal(victory);
      positionVictory();
    }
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
    const won = !conflict && count === total;
    $('progress').textContent = count + ' av ' + total + ' kapybaraar';
    $('hint').disabled = !!conflict || won;
    $('message').textContent = conflict ? 'Sjå over markeringane (' + reason + ').'
      : won ? 'Du greidde det! Alle har fått kvar sin plass.'
      : remaining[0].options.length < (remaining[0].need || 1) ? 'For få ledige ruter i ' + remaining[0].name + '. Sjå over trekka dine.'
      : state.some(Boolean) ? '' : 'Med Kapy kan du trykkje for eit dyr eller sveipe for kryss.';
    cells.forEach((cell, i) => {
      cell.classList.remove('source', 'target', 'partner', 'paired', 'shared');
      cell.classList.toggle('cap', state[i] === 1);
      cell.classList.toggle('bad', !!conflict?.includes(i));
      if (!clues[i]) cell.textContent = state[i] === 2 ? '×' : '';
      cell.setAttribute('aria-label', logic.position(i) + ', område ' + cell.dataset.letter + ', ' +
        (clues[i] ? 'tom pilrute, ' + CappyGuide.directions(clues[i]) : ['tom', 'kapybara', 'kryss'][state[i]]) + (conflict?.includes(i) ? ', konflikt' : ''));
    });
    complete = won;
    if (won && launch) {
      if (launch.date !== daily.today()) {
        $('again').textContent = 'Til Dagens utfordringar';
        $('again').onclick = () => location.assign('../#dagens-utfordringar');
        return;
      }
      daily.store(launch.id, launch.date, 'solved', null, daily.attemptScore(launch.id, launch.date));
      const next = document.querySelector('.daily-game-result a');
      $('again').textContent = next.textContent;
      $('again').onclick = () => location.assign(next.href);
    }
  }

  function coordinates(indices) {
    return indices.map(i => 'R' + (Math.floor(i / n) + 1) + 'K' + (i % n + 1)).join(', ');
  }

  function explain(hint) {
    $('why').hidden = !hint.reasons.length;
    $('whyTitle').textContent = mode === 'classic' ? 'Kvifor er dei andre rutene sperra?' : 'Korleis kom vi hit?';
    $('reasons').replaceChildren();
    for (const { value, options, name, blocked, pairs, choices, distances } of hint.reasons) {
      if (mode !== 'classic') {
        const basis = distances ? 'avstand ' + distances.join(' eller ') : choices.length + ' moglege val';
        $('reasons').append(Vy.el('li', '', 'Frå ' + name + ' (' + basis + ') – ' +
          (value === 1 ? 'dyr i ' : 'kryss i ') + coordinates(blocked) + '.'));
        continue;
      }
      const cause = pairs
        ? 'Kvart lovleg par i ' + name + ' (' + pairs.map(coordinates).join(' / ') + ')'
        : value === 1
        ? 'Kapybaraen i ' + coordinates(options)
        : 'Kvart av dei moglege vala i ' + name + ' (' + coordinates(options) + ')';
      $('reasons').append(Vy.el('li', '', cause + ' sperrar ' + coordinates(blocked) + '.'));
    }
  }

  function showPair({ pairs, targets }, index) {
    $('pair').textContent = 'Neste par';
    const pair = pairs[index];
    const blocker = pair.find(i => logic.clash(i, targets[0]));
    cells.forEach((cell, i) => cell.classList.toggle('paired', pair.includes(i)));
    $('message').textContent = 'Par ' + (index + 1) + ' av ' + pairs.length + ' (ringar) – ' +
      coordinates(pair) + '. ' + coordinates([blocker]) + ' sperrar ' + coordinates([targets[0]]) +
      ' (' + logic.clash(blocker, targets[0]) + '). Alle lovlege par sperrar kvar rute med lilla ramme. Set kryss der.';
    $('pair').hidden = pairs.length === 1;
    $('pair').onclick = () => showPair({ pairs, targets }, (index + 1) % pairs.length);
  }

  function familyHint(move, reveal, index = 0) {
    const { name, options, need, choices, targets, value, distances } = move;
    const answer = value === 1 ? 'Set dyr' : 'Set kryss';
    if (distances) {
      const direction = CappyGuide.directions(clues[options[0]]);
      $('message').textContent = 'Sjå på ' + name + ' (' + direction + '). ' +
        (reveal ? 'Moglege avstandar i ruter – ' + distances.join(', ') + '. ' +
          (value === 1 ? 'Pila krev dyr' : 'Det kan ikkje stå dyr nærare eller like nær i andre retningar') +
          '. ' + answer + ' i ' + coordinates(targets) + '.'
          : 'Kor langt kan det vere til næraste dyr? Alle pilene må nå like langt, utan nærare dyr i nokon retning.');
      return;
    }
    let intro = 'I ' + name + ' manglar det ' + need + ' dyr. ';
    if (move.groups) {
      const [a, b] = move.groups;
      intro = 'Kombiner ' + a.name + ' (' + a.need + ' att) og ' + b.name + ' (' + b.need + ' att). ';
      if (!reveal) {
        for (const i of b.options) {
          if (a.options.includes(i)) cells[i].classList.add('shared');
          else cells[i].classList.replace('source', 'partner');
        }
        $('message').textContent = intro + 'Den første er stipla, den andre prikka. Doble rammer høyrer til begge. Kva val passar saman utan naboskap eller for mange dyr?';
        return;
      }
    }
    if (!reveal) {
      $('message').textContent = intro + 'Finn alle måtane å plassere dei i dei stipla rutene utan naboar eller for mange dyr i ei gruppe.';
      return;
    }
    const why = value === 1 ? 'Alle vala brukar' : move.invalid || move.groups ? 'Ingen av vala brukar' : 'Kvart val har ein nabo til';
    cells.forEach((cell, i) => cell.classList.toggle('paired', choices[index].includes(i)));
    $('message').textContent = intro + 'Val ' + (index + 1) + ' av ' + choices.length +
      ' (ringar) – ' + coordinates(choices[index]) + '. ' + why + ' ' + coordinates(targets) +
      '. ' + answer + ' i lilla ramme.';
    $('pair').hidden = choices.length < 2;
    $('pair').textContent = 'Neste val';
    $('pair').onclick = () => familyHint(move, true, (index + 1) % choices.length);
  }

  $('hint').onclick = () => {
    if (!hint) {
      render();
      hint = logic.nextHint(state);
      if (!hint) return;
      if (launch) daily.track(launch.id, launch.date, 'hint', state.join(''));
      explain(hint);
      for (const i of hint.options) cells[i].classList.add('source');
      if (mode !== 'classic') familyHint(hint, false);
      else if (hint.pairs) {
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
      if ($('viewport').classList.contains('zoomed')) cells[targets[0]].scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (mode !== 'classic') familyHint(hint, true);
      else if (hint.pairs) showPair(hint, 0);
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
  function chooseTool(value) {
    if (clearStroke()) render();
    tool = value;
    board.classList.toggle('tapping', tool === 1);
    if (tool !== PAN) lastMarkTool = tool;
    board.classList.toggle('panning', tool === PAN);
    board.classList.toggle('crossing', tool === 2);
    tools.forEach(b => b.setAttribute('aria-pressed', +b.dataset.tool === tool));
  }
  tools.forEach(button => button.onclick = () => chooseTool(+button.dataset.tool));
  $('restart').onclick = () => {
    session.restart();
    render();
    select(0, true);
    $('message').textContent = 'Brettet er tømt. Angre hentar trekka tilbake.';
  };
  $('undo').onclick = event => {
    const i = session.undo();
    render();
    if (i < 0) return;
    // Pointer undo must never bring the whole page along. Keep the normal
    // keyboard reveal for Ctrl+Z and activation with Enter or Space.
    select(i, !event.detail);
    const viewport = $('viewport');
    if (event.detail && viewport.classList.contains('zoomed')) {
      const cell = cells[i].getBoundingClientRect(), view = viewport.getBoundingClientRect();
      const dx = Math.min(0, cell.left - view.left) + Math.max(0, cell.right - view.right);
      const dy = Math.min(0, cell.top - view.top) + Math.max(0, cell.bottom - view.bottom);
      viewport.scrollBy(dx, dy);
    }
  };
  document.addEventListener('keydown', e => {
    if ($('viewport').hidden || victory.open) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && session.canUndo) {
      e.preventDefault();
      $('undo').click();
    }
  });
  $('mode').onchange = () => location.hash = ($('mode').value === 'classic' ? 5 : $('mode').value) + '-1';
  $('level').onchange = () => location.hash = $('mode').value === 'classic' ? $('level').value + '-1' : mode + '-' + $('level').value;
  const cursors = new Map();
  function nextBoard() {
    const start = mode === 'classic' ? 1 : +$('level').value;
    const key = variantKey() + '-' + start;
    const last = typeof number === 'number' ? number : cursors.get(key) || start;
    const generated = queue.take();
    const next = start + (last - start + 1) % levelSize;
    cursors.set(key, generated ? last : next);
    location.hash = generated || variantKey() + '-' + next;
  }
  $('next').onclick = () => nextBoard();
  function setZoom(large) {
    $('viewport').classList.toggle('zoomed', large);
    $('zoom').textContent = large ? 'Vis heile' : 'Forstørr';
    $('pan').hidden = !large;
    if (!large) {
      if (tool === PAN) chooseTool(lastMarkTool);
      $('viewport').scrollTo(0, 0);
    }
  }
  $('zoom').onclick = () => setZoom(!$('viewport').classList.contains('zoomed'));
  $('print').onclick = () => window.print();
  $('share').onclick = async () => {
    const url = new URL(location.href);
    url.search = '';
    url.hash = variantKey() + '-' + number;
    try {
      await navigator.clipboard.writeText(url.href);
      $('message').textContent = 'Brettlenkja er kopiert utan trekka dine.';
    } catch {
      $('link').hidden = false;
      $('link').value = url.href;
      $('link').select();
    }
  };
  window.addEventListener('hashchange', () => {
    if (launch || daily?.route('cappydoku')) location.reload();
    else openBoard();
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('../dagens-cache.js').catch(() => {});
  }
  openBoard();
})();
