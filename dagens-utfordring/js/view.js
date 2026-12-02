(function (global) {
  'use strict';

  const { el } = Vy;
  const screen = document.getElementById('du-screen');
  const top = document.getElementById('du-top');
  const progress = document.getElementById('du-progress');
  const timer = document.getElementById('du-time');
  let nextDayButton;
  let tomorrowMessage;

  function button(text, onClick, role = 'primary') {
    const node = el('button', 'vp-button vp-button--' + role, text);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  }

  function logo(app) {
    const image = el('img', 'du-app-logo');
    image.src = app.img;
    image.alt = '';
    image.width = 64;
    image.height = 64;
    return image;
  }

  function title(text, app) {
    const block = el('header', 'du-heading');
    const heading = el('h2', 'vp-heading', text);
    heading.tabIndex = -1;
    if (app) block.append(logo(app));
    block.append(heading);
    return { block, heading };
  }

  function updateTimer(time) {
    const formatted = DagensRound.formatTime(time);
    if (timer.textContent !== formatted) timer.textContent = formatted;
  }

  function setProgress(index, count, time) {
    top.hidden = index === null;
    progress.textContent = index === null ? '' : 'Steg ' + (index + 1) + ' av ' + count;
    updateTimer(time);
  }

  function intro(app, help, date, start) {
    const { block, heading } = title(app.name, app);
    if (date) block.prepend(el('p', 'du-date', DagensCalendar.label(date)));
    const begin = button('Vis oppgåva', start);
    screen.replaceChildren(block, el('p', 'vp-prose du-help', help), begin);
    return heading;
  }

  function arena(app, hint, skip) {
    const { block, heading } = title(app.name, app);
    const task = el('div', 'du-task');
    const actions = el('div', 'du-actions');
    const feedback = el('p', 'du-message');
    feedback.setAttribute('role', 'status');
    const hintButton = button('Hint · +' + DagensRound.HINT + ' s', hint, 'tool');
    const skipButton = button('Hopp over · +' + skip.cost + ' s', skip.activate, 'quiet');
    actions.append(hintButton, skipButton);
    screen.replaceChildren(block, task, feedback, actions);
    return { heading, task, actions, hintButton, feedback };
  }

  function source(task) {
    const credit = task.credit ?? task.source;
    const url = credit?.source ?? credit?.url;
    if (typeof url !== 'string' || !url.startsWith('https://')) return null;
    const link = el('a', '', task.credit ? 'Biletkjelde og lisens' : credit.publisher || 'Nyheitskjelde');
    link.href = url;
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    const wrapper = el('p', 'du-source');
    wrapper.append(link);
    return wrapper;
  }

  function feedback(app, task, result, final, advance) {
    const { block, heading } = title(app.name, app);
    const text = el('p', 'vp-notice ' + (result.outcome === 'correct' ? 'vp-notice--success' : 'vp-notice--warning'), result.message);
    const time = el('p', 'du-step-time', DagensRound.formatTime(result.elapsed) + ' speltid'
      + (result.added ? ' · +' + result.added + ' s i tillegg' : ''));
    screen.replaceChildren(block, text, time);
    const link = source(task);
    if (link) screen.append(link);
    screen.append(button(final ? 'Sjå resultatet' : 'Neste steg', advance));
    return heading;
  }

  function result(run, summary, apps, openToday) {
    const { block, heading } = title(summary.title);
    block.prepend(el('p', 'du-date', DagensCalendar.label(run.date)));
    const metrics = el('dl', 'du-metrics');
    for (const [label, value] of [
      ['Speltid', DagensRound.formatTime(summary.elapsed)],
      ['Tillegg', '+' + summary.added + ' s'],
      ['Sluttid', DagensRound.formatTime(summary.total)]
    ]) {
      const metric = el('div', 'vp-panel vp-panel--plain vp-panel--compact');
      metric.append(el('dt', '', label), el('dd', '', value));
      metrics.append(metric);
    }
    const links = el('ul', 'du-result-list');
    for (const item of run.results) {
      const app = apps.get(item.kind);
      const row = el('li', 'vp-panel vp-panel--plain vp-panel--compact du-result-step');
      const copy = el('div', 'du-result-copy');
      const name = el(app.href ? 'a' : 'strong', 'du-app-name', app.name);
      if (app.href) name.href = app.href;
      copy.append(name, el('span', '', { correct: 'Løyst', skipped: 'Hoppa over', wrong: 'Bom' }[item.outcome]));
      row.append(logo(app), copy, el('span', 'du-result-step-time', DagensRound.formatTime(item.elapsed)
        + (item.added ? ' · +' + item.added + ' s' : '')));
      links.append(row);
    }
    const home = el('a', 'vp-button vp-button--tool', 'Til framsida');
    home.href = new URL('../', DagensCalendar.appRoot);
    const solved = el('p', 'du-solved', summary.solved + ' av ' + run.tasks.length + ' oppgåver løyste.');
    tomorrowMessage = el('span', '', ' Neste utfordring kjem ved midnatt.');
    solved.append(tomorrowMessage);
    nextDayButton = button('Opne dagens utfordring', openToday);
    setNewDay(run.date !== DagensCalendar.today());
    const actions = el('div', 'du-actions');
    actions.append(nextDayButton, home);
    screen.replaceChildren(block, metrics, solved, links, actions);
    return heading;
  }

  function setNewDay(available) {
    if (!nextDayButton) return;
    nextDayButton.hidden = !available;
    tomorrowMessage.hidden = available;
  }

  function problem(message, retry, label = 'Prøv att') {
    setProgress(null, 0, 0);
    const { block, heading } = title(message);
    screen.replaceChildren(block);
    if (retry) screen.append(button(label, retry, 'tool'));
    return heading;
  }

  global.DagensView = { updateTimer, setProgress, intro, arena, feedback, result, setNewDay, problem };
})(globalThis);
