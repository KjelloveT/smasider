/* Felles dato, lenkjer og framgang for Dagens utfordringar. */
(function (global) {
  'use strict';
  const calendar = global.DagensCalendar;
  const DAY = 86400000;
  const games = Object.freeze([
    ['duldord', 'Duldord', 'duldord', 'vyrdepil-design/logos/duldord-mala.png', 'green'],
    ['sudoku', 'Sudoku', 'sudoku', 'vyrdepil-design/logos/sudoku-mala.png', 'blue'],
    ['mathdoku', 'Mathdoku', 'sudoku', 'vyrdepil-design/logos/sudoku-mala.png', 'lilac'],
    ['talsmia', 'Talsmia', 'talsmia', 'vyrdepil-design/logos/talsmia-number-forge.png', 'yellow'],
    ['vidfaren', 'Vidfaren', 'vidfaren', 'vyrdepil-design/logos/vidfaren-mala.png', 'blue'],
    ['uvissaord', 'UvissaOrd', 'uvissaord', 'vyrdepil-design/logos/uvissaord-mala.png', 'green'],
    ['ordsmia', 'Ordsmia', 'ordsmia', 'vyrdepil-design/logos/ordsmia-mala.png', 'peach'],
    ['cappydoku', 'Cappydoku', 'sudoku/cappydoku.html', '../sudoku/capy.webp', 'yellow'],
    ['sjakknott', 'Sjakknøtta', 'sjakk', '../sjakk/pieces/logo.png', 'lilac'],
    ['vyrderunden', 'Vyrderunden', 'dagens-utfordring', 'dagens-utfordringar/Vyrde-stoppeklokke.webp', 'peach']
  ]);
  const tiers = Object.freeze([[1, 'Bronse', 'bronse'], [3, 'Sølv', 'solv'], [5, 'Gull', 'gull'], [games.length, 'Diamant', 'diamant']]);
  const ids = new Set(games.map(([id]) => id));
  const start = '2026-12-28';
  const rank = Object.freeze({ started: 1, complete: 2, solved: 3 });

  function dateFrom(day) {
    return new Date(day * DAY).toISOString().slice(0, 10);
  }

  function today() {
    return calendar.dateAt();
  }

  function valid(date) {
    return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(calendar.ordinal(date)) && dateFrom(calendar.ordinal(date)) === date;
  }

  function info(date) {
    const year = date.slice(0, 4);
    const day = calendar.ordinal(date) - calendar.ordinal(year + '-01-01') + 1;
    return { year, day, id: year + '-' + String(day).padStart(3, '0'), level: (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7 };
  }

  function tier(count, goal = games.length) {
    if (count === goal) return [goal, 'Diamant', 'diamant'];
    return tiers.findLast(([min]) => count >= min);
  }

  function points(day = {}) {
    const scores = Object.values(day).flatMap(entry => entry.score ? [entry.score.points] : []);
    return scores.length ? scores.reduce((sum, score) => sum + score, 0) : null;
  }

  function goal(date, day) {
    if (date === today() || day?.cappydoku || Object.values(day || {}).some(entry => entry.goal === games.length)) return games.length;
    // Eldre dagsmerke hadde åtte eller ni oppgåver.
    return day?.sjakknott || points(day) !== null ? 9 : 8;
  }

  function score(...deductions) {
    let points = 10;
    const reasons = [];
    for (const [amount, text] of deductions) {
      const actual = Math.min(points, Math.max(0, Math.round(amount)));
      if (actual) reasons.push({ amount: actual, text });
      points -= actual;
    }
    return { points, reasons };
  }

  function duldordScore(won, guesses) {
    if (!won) return score([8, 'Fullført utan å finne ordet']);
    return score([2 * Math.max(0, guesses - 3), 'Du fann ordet på forsøk ' + guesses]);
  }

  function attempts(id, date) {
    const saved = VyrdepilStorage.getGameState('dagsforsok-' + id);
    return saved?.date === date ? saved : { date };
  }

  function track(id, date, type, signature) {
    if (date !== today() || records()[date]?.[id]?.status >= rank.complete) return;
    const state = attempts(id, date);
    // Same innsending eller hint skal ikkje telje fleire gonger ved dobbeltrykk.
    if (signature !== undefined && state[type + 'Last'] === signature) return;
    state[type] = (state[type] || 0) + 1;
    state[type + 'Last'] = signature;
    VyrdepilStorage.setGameState('dagsforsok-' + id, state);
  }

  function attemptScore(id, date) {
    const { error = 0, hint = 0 } = attempts(id, date);
    return score([error, error === 1 ? 'Eitt feil forsøk' : error + ' feil forsøk'],
      [2 * hint, hint === 1 ? 'Eitt hint' : hint + ' hint']);
  }

  function nextTask(id, day) {
    const index = games.findIndex(game => game[0] === id);
    const order = [...games.slice(index + 1), ...games.slice(0, index)];
    const pending = order.filter(([next]) => !(day?.[next]?.status >= rank.complete));
    return pending.find(([next]) => next !== 'vyrderunden') || pending[0];
  }

  function href(id, path, date) {
    return path + (path.endsWith('.html') ? '' : '/') + '#dagens=' + date + '/' + id;
  }

  function route(...allowed) {
    const match = /^#dagens=(\d{4}-\d{2}-\d{2})\/([a-z]+)$/.exec(location.hash);
    if (!match || !allowed.includes(match[2]) || !valid(match[1])) return null;
    return { date: match[1], id: match[2], current: match[1] === today() };
  }

  function countCompleted(day = {}) {
    return Object.values(day).filter(entry => entry.status >= rank.complete).length;
  }

  function store(id, date, status, result, score) {
    if (!ids.has(id) || !Object.hasOwn(rank, status) || date < start || date !== today()) return;
    if (status === 'started') return VyrdepilStorage.recordDailyChallenge(date, id, rank[status], result);
    const before = records()[date];
    if (before?.[id]?.status >= rank.complete) return true;
    const stored = VyrdepilStorage.recordDailyChallenge(date, id, rank[status], result, score, games.length);
    if (typeof document !== 'undefined') updateResults?.(true);
    if (!stored) return stored;
    const previous = countCompleted(before);
    const earned = countCompleted(records()[date]);
    for (const [threshold] of tiers) {
      if (previous < threshold && earned >= threshold) VyrdepilStorage.queueDailyAward(date, threshold);
    }
    return stored;
  }

  function records() {
    const result = Object.create(null);
    for (const entry of VyrdepilStorage.getDailyChallenges()) {
      if (!ids.has(entry.id) || !valid(entry.date) || entry.date < start || entry.date > today()) continue;
      // Vis òg forsøk frå den første førehandsvisinga med den nye skalaen.
      // Tidlegare dagsmerke og sjølve lagringa blir ståande urørte.
      if (entry.id === 'duldord' && entry.date >= '2027-01-01' && entry.score &&
          entry.result >= 1 && entry.result <= 6) {
        entry.score = duldordScore(entry.status === rank.solved, entry.result);
      }
      (result[entry.date] ||= Object.create(null))[entry.id] = entry;
    }
    return result;
  }

  function streaks(dates, date, school = false) {
    const active = new Set(dates.filter(key => key <= date && (!school || info(key).level < 5)).map(calendar.ordinal));
    function previous(day) {
      do { day--; } while (school && info(dateFrom(day)).level >= 5);
      return day;
    }
    let end = calendar.ordinal(date);
    if (!active.has(end)) end = previous(end);
    let current = 0;
    while (active.has(end)) { current++; end = previous(end); }
    let longest = 0, span = 0, last;
    for (const day of Array.from(active).sort((a, b) => a - b)) {
      span = previous(day) === last ? span + 1 : 1;
      longest = Math.max(longest, span);
      last = day;
    }
    return { current, longest };
  }

  function summary(container, day, current) {
    const count = countCompleted(day);
    const first = games.find(([id]) => !(day?.[id]?.status >= rank.complete));
    const label = document.createElement('strong');
    label.textContent = (first ? count + ' av ' + games.length + ' fullførte' : 'I mål!') +
      ' · ' + (points(day) ?? 0) + ' av ' + games.length * 10 + ' poeng';
    container.replaceChildren(label);
    if (!current && first) {
      const start = document.createElement('a');
      start.className = 'vp-button vp-button--positive vp-button--compact';
      start.href = href(first[0], first[2], today());
      start.textContent = (count || day?.[first[0]] ? 'Hald fram med ' : 'Start med ') + first[1];
      container.append(start);
    }
    if (!current) return;
    const trail = document.createElement('ol');
    trail.className = 'daily-trail';
    games.forEach(([id, name, path, logo]) => {
      const entry = day?.[id];
      const step = document.createElement('li');
      const link = document.createElement('a');
      link.href = '../' + href(id, path, today());
      const done = entry?.status >= rank.complete;
      const status = done ? (entry.status === rank.solved ? 'Løyst' : 'Fullført') : entry ? 'Pågår' : 'Ikkje byrja';
      link.title = name + ' · ' + status + (entry?.score ? ' · ' + entry.score.points + ' poeng' : '');
      link.setAttribute('aria-label', link.title);
      link.toggleAttribute('data-done', done);
      if (id === current) link.setAttribute('aria-current', 'step');
      const img = document.createElement('img');
      img.alt = '';
      img.src = logo.startsWith('../') ? logo : '../_resources/' + logo;
      link.append(img);
      if (id === 'mathdoku') link.append('+');
      if (done) link.append('✓ ' + (entry.score?.points ?? ''));
      step.append(link);
      trail.append(step);
    });
    container.append(trail);
  }

  let updateResults;
  function navigation(launch, root, heading) {
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Dagens utfordringar');
    nav.className = 'daily-return vp-panel vp-panel--plain vp-panel--compact';
    const home = document.createElement('a');
    home.className = 'vp-button vp-button--tool';
    home.href = '../#dagens-utfordringar';
    home.textContent = 'Til Dagens utfordringar';
    const share = document.createElement('button');
    share.type = 'button';
    share.className = 'vp-button vp-button--quiet';
    share.textContent = 'Kopier oppgåvelenkje';
    const feedback = document.createElement('span');
    feedback.setAttribute('role', 'status');
    share.addEventListener('click', async () => {
      try {
        const url = new URL(location.href);
        url.search = '';
        url.hash = 'dagens=' + launch.date + '/' + launch.id;
        await navigator.clipboard.writeText(url.href);
        feedback.textContent = 'Oppgåvelenkja er kopiert.';
      } catch {
        feedback.textContent = 'Kopier adressa frå adressefeltet.';
      }
    });
    const expired = document.createElement('p');
    expired.hidden = launch.current;
    expired.textContent = 'Denne lenkja gjeld ein annan dag. Gå til samlinga for dagens oppgåver.';
    if (!launch.current && root.tagName === 'MAIN') {
      root.classList.add('daily-expired');
      const ordinary = document.createElement('a');
      ordinary.className = 'vp-button vp-button--tool';
      ordinary.href = location.pathname;
      ordinary.textContent = 'Opne spelet';
      nav.append(ordinary);
    }
    nav.append(home, share, feedback, expired);
    share.hidden = !launch.current;
    if (heading) nav.prepend(heading);
    root.prepend(nav);
    if (launch.current) {
      const progress = document.createElement('div');
      progress.className = 'daily-summary';
      const title = document.createElement('h2');
      title.className = 'vp-heading daily-game-title';
      title.textContent = 'Dagens utfordringar · ' + games.find(([id]) => id === launch.id)[1];
      nav.prepend(title, progress);
      const result = document.createElement('div');
      result.className = 'daily-game-result vp-panel vp-panel--compact vp-panel--soft';
      const mascot = document.createElement('img');
      mascot.className = 'daily-result-mascot';
      mascot.src = '../_resources/vyrdepil-design/mascot/vyrde-04.png';
      mascot.alt = 'Vyrde heiar på deg';
      mascot.width = mascot.height = 84;
      result.hidden = true;
      const detail = document.createElement('div');
      detail.setAttribute('aria-live', 'polite');
      const next = document.createElement('a');
      next.className = 'vp-button vp-button--tool';
      result.append(mascot, detail, next);
      nav.after(result);
      let shown;
      updateResults = (justCompleted) => {
        if (launch.date !== today()) { result.hidden = true; return; }
        const day = records()[launch.date];
        summary(progress, day, launch.id);
        const entry = day?.[launch.id];
        if (!(entry?.status >= rank.complete)) {
          shown = undefined;
          result.hidden = true;
          return;
        }
        const key = countCompleted(day);
        if (shown === key) return;
        shown = key;
        const task = nextTask(launch.id, day);
        next.href = task ? '../' + href(task[0], task[2], launch.date) : home.href;
        next.textContent = task ? 'Neste oppgåve · ' + task[1] : 'I mål! Sjå resultata';
        result.hidden = false;
        if (entry.score) {
          const label = document.createElement('strong');
          label.textContent = entry.score.points + ' av 10 poeng';
          detail.replaceChildren(label);
          if (entry.score.reasons.length) {
            const list = document.createElement('ul');
            for (const { amount, text } of entry.score.reasons) {
              const reason = document.createElement('li');
              reason.textContent = '−' + amount + ' p · ' + text;
              list.append(reason);
            }
            detail.append(list);
          }
        }
        if (justCompleted === true) global.requestAnimationFrame(() => result.scrollIntoView({ block: 'nearest' }));
      };
      global.addEventListener('storage', updateResults);
      global.addEventListener('pageshow', updateResults);
      document.addEventListener('visibilitychange', updateResults);
      updateResults();
    }
    return nav;
  }

  global.DagensSamling = { games, tiers, rank, today, valid, info, tier, href, route, store, records, countCompleted, streaks, summary, navigation, start, goal, points, score, duldordScore, track, attemptScore, nextTask };
})(globalThis);
