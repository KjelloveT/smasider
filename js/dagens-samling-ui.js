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

  function badge(date, metal, muted = false) {
    const info = daily.info(date);
    const badge = make('span', 'daily-medal' + (muted ? ' daily-medal--muted' : ''));
    const img = make('img');
    img.alt = '';
    img.width = 74;
    img.height = 95;
    img.src = resource + 'Dagsmerke-' + metal[2] + '.webp';
    const code = make('span', 'daily-medal-code');
    code.setAttribute('aria-hidden', 'true');
    code.append(make('b', '', String(info.day)), make('b', '', info.year.slice(-2)));
    badge.append(img, code);
    return badge;
  }

  function resultText(id, entry) {
    if (!entry) return 'Ikkje starta';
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
  if (hub) for (const [id, name, , logo, color] of daily.games) {
    const card = make('li', 'daily-card daily-card--' + color);
    const top = make('div', 'daily-card-art');
    const img = make('img');
    img.src = '_resources/' + logo;
    img.alt = '';
    img.width = img.height = 54;
    top.append(img);
    if (id === 'mathdoku') top.append(make('b', 'daily-card-plus', '+'));
    top.append(make('span', 'daily-tag', 'Dagens'));
    const title = make('h3', '', name);
    const status = make('p', 'daily-card-status');
    const action = make('a', 'daily-action');
    card.append(top, title, status, action);
    hub.querySelector('.daily-cards').append(card);
    cards.set(id, { status, action });
  }

  const countOf = day => Object.values(day).filter(entry => entry.status > 1).length;
  function render() {
    const date = daily.today();
    const info = daily.info(date);
    const records = daily.records();
    const days = Object.keys(records).filter(key => countOf(records[key]));
    const streak = daily.streaks(days, date);
    const school = daily.streaks(days, date, true);
    if (hub) {
      const progress = records[date] || {};
      const count = countOf(progress);
      const earned = daily.tier(count);
      const next = daily.tiers.find(([min]) => min > count);
      const dateLabel = hub.querySelector('.daily-date');
      dateLabel.dateTime = date;
      dateLabel.textContent = DagensCalendar.label(date);
      hub.querySelector('.daily-code').textContent = '#' + info.id;
      hub.querySelector('.daily-welcome').textContent = count === 8 ? 'Du fullførte alle åtte. Strålande jobba!'
        : count ? 'Godt jobba! Vel den neste utfordringa når du er klar.' : 'Velkomen! Klar for dagens runde?';
      const target = hub.querySelector('.daily-next');
      target.replaceChildren();
      if (next) {
        const left = next[0] - count;
        target.append(badge(date, next, true), make('span', '', next[1] + ' · ' + left + (left === 1 ? ' att' : ' att')));
      }
      const medal = hub.querySelector('.daily-earned');
      medal.replaceChildren();
      if (earned) medal.append(badge(date, earned));
      medal.append(make('strong', '', earned ? earned[1] + 'merket' : 'Første mål er bronse'));
      hub.querySelector('.daily-streak').textContent = streak.current;
      hub.querySelector('.daily-school').textContent = school.current;
      hub.querySelector('.daily-count').textContent = count + ' av 8 fullførte';
      hub.querySelector('progress').value = count;
      for (const [id, name, path] of daily.games) {
        const { status, action } = cards.get(id);
        const entry = progress[id];
        status.textContent = resultText(id, entry);
        const label = entry?.status > 1 ? 'Resultat' : entry ? 'Hald fram' : 'Start';
        action.href = daily.href(id, path, date);
        action.textContent = label;
        action.setAttribute('aria-label', label + ' ' + name);
      }
    }
    if (history) {
      const list = history.querySelector('.daily-history');
      list.replaceChildren();
      history.querySelector('.daily-longest').textContent = 'Lengste daglege rekkje ' + streak.longest + ' dagar · Lengste skulevekerekkje ' + school.longest + ' dagar';
      for (const key of days.sort().reverse()) {
        const count = countOf(records[key]), metal = daily.tier(count);
        const item = make('li');
        item.append(badge(key, metal), make('strong', '', metal[1]), make('span', '', DagensCalendar.label(key)), make('span', '', count + ' av 8 fullførte'));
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
})();
