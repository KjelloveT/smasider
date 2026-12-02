(function (global) {
  'use strict';

  const DAY = 86400000;
  const dateFormat = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Europe/Oslo' });
  const labelFormat = new Intl.DateTimeFormat('nn-NO', { dateStyle: 'long', timeZone: 'UTC' });
  const appRoot = typeof document === 'undefined' ? null : new URL('../', document.currentScript.src);
  let serverOffset = 0;
  let newsRequest;

  function dateAt(time = Date.now()) {
    return dateFormat.format(new Date(time));
  }

  function today() {
    return dateAt(Date.now() + serverOffset);
  }

  function ordinal(date) {
    return Date.parse(date + 'T00:00:00Z') / DAY;
  }

  function label(date) {
    return labelFormat.format(new Date(ordinal(date) * DAY));
  }

  function loadNews(refresh = false) {
    if (refresh) newsRequest = null;
    if (!newsRequest) {
      const started = Date.now();
      newsRequest = fetch(new URL('data/news.json', appRoot), {
        cache: 'no-cache', credentials: 'omit', signal: AbortSignal.timeout(4500)
      }).then(async response => {
        if (!response.ok) throw Error('Nyheitsspørsmåla kunne ikkje lastast.');
        const timestamp = Date.parse(response.headers.get('Date'));
        if (Number.isFinite(timestamp)) {
          serverOffset = timestamp + (Date.now() - started) / 2 - Date.now();
        }
        const data = await response.json();
        if (data.app !== 'dagens-utfordring' || data.version !== 1 || !data.questions) {
          throw Error('Nyheitsspørsmåla har feil format.');
        }
        return data.questions;
      }).catch(() => {
        newsRequest = null;
        return null;
      });
    }
    return newsRequest;
  }

  global.DagensCalendar = { appRoot, dateAt, today, ordinal, label, loadNews };
})(globalThis);
