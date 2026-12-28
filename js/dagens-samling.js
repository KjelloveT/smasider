/* Felles dato, lenkjer og framgang for Dagens utfordringar. */
(function (global) {
  'use strict';
  const calendar = global.DagensCalendar;
  const DAY = 86400000;
  const games = Object.freeze([
    ['vyrderunden', 'Vyrderunden', 'dagens-utfordring', 'dagens-utfordringar/Vyrde-stoppeklokke.webp', 'peach'],
    ['duldord', 'Duldord', 'duldord', 'duldord.png', 'green'],
    ['sudoku', 'Sudoku', 'sudoku', 'vyrdepil-design/logos/sudoku-mala.png', 'blue'],
    ['mathdoku', 'Mathdoku', 'sudoku', 'vyrdepil-design/logos/sudoku-mala.png', 'lilac'],
    ['talsmia', 'Talsmia', 'talsmia', 'talsmia.png', 'yellow'],
    ['vidfaren', 'Vidfaren', 'vidfaren', 'vidfaren.png', 'blue'],
    ['uvissaord', 'UvissaOrd', 'uvissaord', 'vyrdepil-design/logos/uvissaord-mala.png', 'green'],
    ['ordsmia', 'Ordsmia', 'ordsmia', 'ordsmia.png', 'peach']
  ]);
  const tiers = Object.freeze([[1, 'Bronse', 'bronse'], [3, 'Sølv', 'solv'], [5, 'Gull', 'gull'], [8, 'Diamant', 'diamant']]);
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

  function tier(count) {
    return tiers.findLast(([min]) => count >= min);
  }

  function href(id, path, date) {
    return path + '/#dagens=' + date + '/' + id;
  }

  function route(...allowed) {
    const match = /^#dagens=(\d{4}-\d{2}-\d{2})\/([a-z]+)$/.exec(location.hash);
    if (!match || !allowed.includes(match[2]) || !valid(match[1])) return null;
    return { date: match[1], id: match[2], current: match[1] === today() };
  }

  function countCompleted(day = {}) {
    return Object.values(day).filter(entry => entry.status >= rank.complete).length;
  }

  function store(id, date, status, result) {
    if (!ids.has(id) || !Object.hasOwn(rank, status) || date < start || date !== today()) return;
    if (status === 'started') return VyrdepilStorage.recordDailyChallenge(date, id, rank[status], result);
    const before = records()[date];
    const stored = VyrdepilStorage.recordDailyChallenge(date, id, rank[status], result);
    if (!stored || before?.[id]?.status >= rank.complete) return stored;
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

  function navigation(launch, root, heading) {
    const nav = document.createElement('nav');
    nav.setAttribute('aria-label', 'Dagens utfordringar');
    nav.className = 'daily-return';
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
      ordinary.href = './';
      ordinary.textContent = 'Opne spelet';
      nav.append(ordinary);
    }
    nav.append(home, share, feedback, expired);
    share.hidden = !launch.current;
    if (heading) nav.prepend(heading);
    root.prepend(nav);
    return nav;
  }

  global.DagensSamling = { games, tiers, rank, today, valid, info, tier, href, route, store, records, countCompleted, streaks, navigation, start };
})(globalThis);
