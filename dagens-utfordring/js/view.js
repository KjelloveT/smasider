(function (global) {
  'use strict';

  const { el } = Vy;
  const screen = document.getElementById('du-screen');
  const top = document.getElementById('du-top');
  const progress = document.getElementById('du-progress');
  const progressLabel = document.getElementById('du-progress-label');
  const timer = document.getElementById('du-time');
  let nextDayButton;
  let tomorrowMessage;
  let stopExample;

  function closeExample() {
    stopExample?.();
    stopExample = null;
  }

  function show(...nodes) {
    closeExample();
    screen.replaceChildren(...nodes);
    hydrateIcons(screen);
  }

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

  function icon(name, size = 20) {
    const node = el('span');
    node.dataset.icon = name;
    node.dataset.iconSize = size;
    node.setAttribute('aria-hidden', 'true');
    return node;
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

  function setProgress(index, count, time, results = []) {
    top.hidden = index === null;
    progressLabel.textContent = index === null ? '' : 'Steg ' + (index + 1) + ' av ' + count;
    const nodes = Array.from({ length: count }, (_, position) => {
      const outcome = results[position]?.outcome;
      const step = el('li', 'du-progress-step');
      const bubble = el('span', 'du-progress-bubble');
      const state = outcome === 'correct' ? 'løyst' : outcome === 'wrong' ? 'bom'
        : outcome === 'skipped' ? 'hoppa over' : index === position ? 'pågår' : 'ventar';
      step.dataset.outcome = outcome ?? '';
      step.setAttribute('aria-label', 'Steg ' + (position + 1) + ', ' + state);
      if (index === position) step.setAttribute('aria-current', 'step');
      if (outcome) bubble.append(icon(outcome === 'correct' ? 'check' : outcome === 'skipped' ? 'minus' : 'x', 19));
      else bubble.textContent = String(position + 1);
      bubble.setAttribute('aria-hidden', 'true');
      step.append(bubble);
      return step;
    });
    progress.replaceChildren(...nodes);
    hydrateIcons(progress);
    updateTimer(time);
  }

  function intro(app, help, date, start, example) {
    const { block, heading } = title(app.name, app);
    if (date) block.prepend(el('p', 'du-date', DagensCalendar.label(date)));
    const instructions = el('div', 'vp-prose du-instructions');
    instructions.append(...help.map(line => el('p', 'du-help', line)));
    const actions = el('div', 'du-actions');
    const practice = el('section', 'vp-panel vp-panel--plain du-example');
    practice.id = 'du-example';
    practice.hidden = true;
    practice.setAttribute('aria-labelledby', 'du-example-title');
    const sampleTitle = el('h3', 'vp-heading', 'Øvingsdøme');
    sampleTitle.id = 'du-example-title';
    sampleTitle.tabIndex = -1;
    const mount = el('div', 'du-example-task');
    practice.append(sampleTitle, el('p', 'du-help', 'Du kan prøve dømet utan stoppeklokke.'), mount);

    const tryIt = button('Prøv eit døme', () => {
      const opening = practice.hidden;
      practice.hidden = !opening;
      tryIt.setAttribute('aria-expanded', String(opening));
      tryIt.textContent = opening ? 'Lukk dømet' : 'Prøv eit døme';
      if (opening) {
        stopExample = DagensExample.mount(mount, example);
        sampleTitle.focus({ preventScroll: true });
      } else {
        closeExample();
      }
    }, 'tool');
    tryIt.setAttribute('aria-expanded', 'false');
    tryIt.setAttribute('aria-controls', practice.id);
    actions.append(button('Vis oppgåva', start), tryIt);
    show(block, instructions, actions, practice);
    return heading;
  }

  function arena(app, kind, hint, skip) {
    const { block, heading } = title(app.name, app);
    const task = el('div', 'du-task');
    task.dataset.kind = kind;
    const actions = el('div', 'du-actions');
    const feedback = el('p', 'du-message');
    feedback.setAttribute('role', 'status');
    const hintButton = button('Hint · +' + DagensRound.HINT + ' s', hint, 'tool');
    const skipButton = button('Hopp over · +' + skip.cost + ' s', skip.activate, 'quiet');
    actions.append(hintButton, skipButton);
    show(block, task, feedback, actions);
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
    const correct = result.outcome === 'correct';
    const notice = el('div', 'vp-notice du-feedback ' + (correct ? 'vp-notice--success' : 'vp-notice--warning'));
    const badge = el('span', 'vp-notice-icon');
    badge.append(icon(correct ? 'check' : 'alertTriangle', 24));
    notice.append(badge, el('p', '', result.message));
    const time = el('div', 'vp-panel vp-panel--plain vp-panel--compact du-step-time');
    const clockText = el('div');
    clockText.append(el('p', '', 'Speltid dette steget'), el('strong', '', DagensRound.formatTime(result.elapsed)));
    if (result.added) clockText.append(el('p', '', '+' + result.added + ' s i tillegg'));
    time.append(icon('clock', 30), clockText);
    const link = source(task);
    const nodes = [block, notice];
    if (task.kind === 'kims' && correct) nodes.push(DagensPuzzles.memoryBoard(task, true).grid);
    nodes.push(time);
    if (link) nodes.push(link);
    nodes.push(button(final ? 'Sjå resultatet' : 'Neste steg', advance));
    show(...nodes);
    return heading;
  }

  function rankImage(level, className, lazy = false) {
    const image = el('img', className);
    image.src = new URL('resources/resultat/' + level.image + '.jpg', DagensCalendar.appRoot);
    image.alt = '';
    image.width = 512;
    image.height = 512;
    image.decoding = 'async';
    if (lazy) image.loading = 'lazy';
    return image;
  }

  function rankPanel(rank) {
    const levels = DagensRound.levels;
    const { block, heading } = title(levels[rank].name);
    const art = el('div', 'du-rank-art');
    art.append(rankImage(levels[rank], 'du-rank-illustration'), block);

    const thermometer = el('div', 'du-thermometer');
    thermometer.style.setProperty('--du-rank-progress', (levels.length - rank - 1) / (levels.length - 1));
    const tube = el('div', 'du-thermometer-tube');
    tube.setAttribute('aria-hidden', 'true');
    tube.append(el('span', 'du-thermometer-fill'));
    const scale = el('ol', 'du-rank-scale');
    scale.setAttribute('aria-label', 'Nivå på resultatskalaen');
    levels.forEach((level, index) => {
      const row = el('li', 'du-rank-level');
      row.append(rankImage(level, 'du-rank-thumb', true), el('span', '', level.name));
      if (index === rank) {
        row.setAttribute('aria-current', 'true');
        row.append(icon('check', 18));
      }
      scale.append(row);
    });
    thermometer.append(tube, scale);
    const panel = el('section', 'vp-panel vp-panel--plain du-rank-panel');
    panel.setAttribute('aria-label', 'Resultatnivå');
    panel.append(art, thermometer);
    return { panel, heading };
  }

  function result(run, summary, apps, openToday) {
    const finalTime = el('div', 'vp-panel vp-panel--soft du-final-time');
    const grain = el('div', 'vp-decor vp-decor--grain');
    grain.setAttribute('aria-hidden', 'true');
    const finalContent = el('div', 'vp-content du-final-time-content');
    const label = el('p', '', 'Sluttid');
    label.prepend(icon('clock', 26));
    finalContent.append(label, el('strong', '', DagensRound.formatTime(summary.total)), el('p', 'du-date', DagensCalendar.label(run.date)));
    finalTime.append(grain, finalContent);
    const { panel, heading } = rankPanel(summary.rank);
    const metrics = el('dl', 'du-metrics');
    for (const [label, value] of [
      ['Speltid', DagensRound.formatTime(summary.elapsed)],
      ['Tidstillegg', '+' + summary.added + ' s']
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
      const name = el(app.href ? 'a' : 'span', 'du-app-name', app.name);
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
    show(finalTime, panel, metrics, solved, links, actions);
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
    show(block, ...(retry ? [button(label, retry, 'tool')] : []));
    return heading;
  }

  global.DagensView = { updateTimer, setProgress, intro, closeExample, arena, feedback, result, setNewDay, problem };
})(globalThis);
