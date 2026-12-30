(function () {
  'use strict';
  const daily = DagensSamling;
  const hub = document.querySelector('#dagens-utfordringar');
  const history = document.querySelector('#dagsmerke');
  const resource = '_resources/dagens-utfordringar/';

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function badge(date, metal, points) {
    const info = daily.info(date);
    const badge = make('span', 'daily-medal');
    const img = make('img');
    img.alt = metal[1] + ' · ' + DagensCalendar.label(date);
    img.width = 74;
    img.height = 95;
    img.src = resource + 'Dagsmerke-' + metal[2] + '.webp';
    const code = make('span', 'daily-medal-code');
    code.setAttribute('aria-hidden', 'true');
    code.append(make('b', '', String(info.day)), make('b', '', info.year.slice(-2)));
    if (points === null) badge.append(img, code);
    else {
      badge.classList.add('daily-medal--points', 'daily-medal--' + metal[2]);
      badge.setAttribute('role', 'img');
      badge.setAttribute('aria-label', img.alt + ' · ' + points + ' poeng');
      const ribbon = make('span', 'daily-medal-points', points + 'p');
      ribbon.setAttribute('aria-hidden', 'true');
      badge.append(ribbon, code);
    }
    return badge;
  }

  function medalFor(date, day) {
    return daily.tier(daily.countCompleted(day), daily.goal(date, day));
  }

  function resultText(id, entry) {
    if (!entry) return '';
    if (entry.status === 1) return 'Pågår';
    const label = entry.status === 3 ? 'Løyst' : 'Fullført';
    if (id === 'duldord' && entry.status === 2) return 'Fullført · 6 forsøk';
    if (entry.result === null) return label;
    if (id === 'duldord') return label + ' · ' + entry.result + '/6';
    if (id === 'uvissaord') return label + ' · ' + entry.result + '/5';
    if (id === 'vyrderunden') {
      return label + ' · ' + Math.floor(entry.result / 60) + ':' + String(entry.result % 60).padStart(2, '0');
    }
    return label;
  }

  const cards = new Map();
  const appLogos = [];
  if (hub) for (const [id, name, , appId, color] of daily.games) {
    const card = make('li', 'daily-card daily-card--' + color);
    const top = make('div', 'daily-card-art');
    const emblem = make('span', 'daily-card-logo');
    const img = make('img');
    if (appId) appLogos.push({ image: img, appId });
    else img.src = resource + 'Vyrde-stoppeklokke.webp';
    img.alt = '';
    img.width = img.height = 54;
    emblem.append(img);
    if (id === 'mathdoku') emblem.append(make('b', 'daily-card-plus', '+'));
    top.append(make('span', 'daily-tag', 'Dagens'), emblem);
    const title = make('h3', '', name);
    const status = make('p', 'daily-card-status');
    const action = make('a', 'daily-action');
    card.append(top, title, status, action);
    hub.querySelector('.daily-cards').append(card);
    cards.set(id, { status, action });
  }

  if (appLogos.length) window.VyrdepilDesign?.loadRegistry().then(registry => {
    for (const { image, appId } of appLogos) {
      const path = registry.logo.files[appId];
      if (path) image.src = path;
    }
  }).catch(() => {}); // Kortnamn og lenkjer verkar også når designregisteret manglar.

  const medals = hub?.querySelector('.daily-medals');
  const dialog = hub?.querySelector('.daily-celebration');
  let medalRowKey;
  let awardDate;
  let checkingAward = false;
  const focusedOutsideDialog = () => document.activeElement !== document.body && hub.contains(document.activeElement);

  if (dialog) {
    const close = dialog.querySelector('button');
    close.addEventListener('click', () => Vy.closeModal(dialog));
    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      event.preventDefault();
      close.focus();
    });
    dialog.addEventListener('close', () => {
      if (!focusedOutsideDialog()) hub.querySelector('.daily-action').focus({ preventScroll: true });
    });
  }

  async function congratulate(date, count) {
    const earned = daily.tier(count);
    if (!earned || checkingAward || document.hidden || Vy.anyModalOpen()) return;
    checkingAward = true;
    function show() {
      if (document.hidden || Vy.anyModalOpen() || date !== daily.today()) return;
      const day = daily.records()[date];
      const currentCount = daily.countCompleted(day);
      const tier = daily.tier(currentCount);
      if (!tier || !VyrdepilStorage.claimDailyAward(date, tier[0])) return;
      const next = daily.tiers.find(([minimum]) => minimum > currentCount);
      const steps = next && next[0] - currentCount;
      const title = next ? 'Gratulerer med ' + tier[1].toLowerCase() + '!' : 'Gratulerer med diamant!';
      const message = next ? steps + (steps === 1 ? ' utfordring' : ' utfordringar') + ' att til ' + next[1].toLowerCase() + '.'
        : 'Du fullførte alle ni utfordringane.';
      awardDate = date;
      dialog.querySelector('.daily-award-art').replaceChildren(badge(date, tier, daily.points(day)));
      dialog.querySelector('#daily-award-title').textContent = title;
      dialog.querySelector('#daily-award-copy').textContent = message;
      Vy.openModal(dialog);
    }
    try {
      await VyrdepilStorage.withDailyAwardLock(show);
    } catch {
      // A blocked lock leaves the saved medal visible in the collection.
    } finally {
      checkingAward = false;
    }
  }

  function render() {
    const date = daily.today();
    const records = daily.records();
    const days = Object.keys(records).filter(key => daily.countCompleted(records[key])).sort().reverse();
    if (hub) {
      if (dialog.open && awardDate !== date) Vy.closeModal(dialog);
      const progress = records[date];
      const count = daily.countCompleted(progress);
      const dateLabel = hub.querySelector('.daily-date');
      dateLabel.dateTime = date;
      dateLabel.textContent = DagensCalendar.label(date);
      const key = days.map(day => day + ':' + medalFor(day, records[day])[0] + ':' + daily.points(records[day])).join('|');
      if (medalRowKey !== key) {
        medals.replaceChildren(...days.map(day => badge(day, medalFor(day, records[day]), daily.points(records[day]))));
        medals.hidden = !days.length;
        medalRowKey = key;
      }
      for (const [id, name, path] of daily.games) {
        const { status, action } = cards.get(id);
        const entry = progress?.[id];
        status.textContent = resultText(id, entry);
        status.hidden = !entry;
        const label = entry?.status > 1 ? 'Resultat' : entry ? 'Hald fram' : 'Start';
        action.href = daily.href(id, path, date);
        action.textContent = label;
        action.setAttribute('aria-label', label + ' ' + name);
      }
      congratulate(date, count);
    }
    if (history) {
      const streak = daily.streaks(days, date);
      const school = daily.streaks(days, date, true);
      history.querySelector('.daily-streaks').textContent = 'Dagleg rekkje ' + streak.current + ' dagar · Skulevekerekkje ' + school.current + ' dagar';
      const list = history.querySelector('.daily-history');
      list.replaceChildren();
      history.querySelector('.daily-longest').textContent = 'Lengste daglege rekkje ' + streak.longest + ' dagar · Lengste skulevekerekkje ' + school.longest + ' dagar';
      for (const key of days) {
        const day = records[key];
        const count = daily.countCompleted(day), metal = medalFor(key, day);
        const item = make('li');
        item.append(badge(key, metal, daily.points(day)), make('strong', '', metal[1]), make('span', '', DagensCalendar.label(key)), make('span', '', count + ' av ' + daily.goal(key, day) + ' fullførte'));
        list.append(item);
      }
      history.querySelector('.daily-empty').hidden = Boolean(days.length);
    }
  }

  if (hub && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('dagens-cache.js').catch(() => {});
  }

  render();
  let current = daily.today();
  setInterval(() => {
    const date = daily.today();
    if (date !== current) { current = date; render(); }
  }, 1000);
  window.addEventListener('storage', render);
  window.addEventListener('pageshow', render);
  window.addEventListener('focus', render);
  document.addEventListener('visibilitychange', render);
  document.addEventListener('close', event => { if (event.target !== dialog) render(); }, true);
})();
