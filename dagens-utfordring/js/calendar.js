(function (global) {
  'use strict';

  const DAY = 86400000;
  const dateFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Oslo', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const months = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
  const appRoot = typeof document === 'undefined' || !document.currentScript?.src ? null : new URL('../', document.currentScript.src);
  let newsRequest;

  function dateAt(time = Date.now()) {
    const parts = Object.fromEntries(dateFormat.formatToParts(new Date(time)).map(part => [part.type, part.value]));
    return [parts.year, parts.month, parts.day].join('-');
  }

  function today() {
    return dateAt();
  }

  function ordinal(date) {
    return Date.parse(date + 'T00:00:00Z') / DAY;
  }

  function label(date) {
    const [year, month, dayOfMonth] = date.split('-').map(Number);
    return dayOfMonth + '. ' + months[month - 1] + ' ' + year;
  }

  function loadNews(refresh = false) {
    if (refresh) newsRequest = null;
    if (!newsRequest) {
      newsRequest = fetch(new URL('data/news.json', appRoot), {
        cache: 'no-cache', credentials: 'omit', signal: AbortSignal.timeout(4500)
      }).then(async response => {
        if (!response.ok) throw Error('Nyheitsspørsmåla kunne ikkje lastast.');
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
