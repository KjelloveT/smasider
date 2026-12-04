(function (global) {
  'use strict';

  const { el } = Vy;
  const introSign = document.getElementById('du-intro');
  const dateBadge = document.getElementById('du-date');
  const screen = document.getElementById('du-screen');
  const top = document.getElementById('du-top');
  const stepHeading = document.getElementById('du-step-heading');
  const progress = document.getElementById('du-progress');
  const progressLabel = document.getElementById('du-progress-label');
  const timer = document.getElementById('du-time');
  const extraTime = document.getElementById('du-time-extra');
  const timeAnnouncement = document.getElementById('du-time-announcement');
  let penaltyTimeout;
  let visiblePenalty = 0;
  let nextDayButton;
  let tomorrowMessage;
  let stopExample;
  let stopRank;

  function closeExample() {
    stopExample?.();
    stopExample = null;
  }

  function show(...nodes) {
    closeExample();
    stopRank?.();
    stopRank = null;
    screen.replaceChildren(...nodes);
    hydrateIcons(screen);
  }

  function button(text, onClick, role = 'primary') {
    const node = el('button', 'vp-button vp-button--' + role, text);
    node.type = 'button';
    DagensTiles.bindTap(node, onClick);
    return node;
  }

  function logo(app) {
    const image = el('img', 'du-app-logo');
    image.src = app.img;
    image.alt = '';
    image.width = 96;
    image.height = 96;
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
    if (app) {
      block.classList.add('du-app-heading');
      block.append(logo(app));
    }
    block.append(heading);
    return { block, heading };
  }

  function stepTitle(app, entering = false) {
    const { block, heading } = title(app.name, app);
    block.classList.toggle('du-heading--arrival', entering);
    stepHeading.replaceChildren(block);
    return heading;
  }

  function setRound(date, started) {
    introSign.classList.toggle('du-sr-only', started);
    introSign.parentElement.classList.toggle('du-shell--started', started);
    if (dateBadge.dateTime === date) return;
    dateBadge.dateTime = date;
    dateBadge.hidden = false;
    dateBadge.replaceChildren(icon('calendar', 16), el('span', '', DagensCalendar.label(date)));
    hydrateIcons(dateBadge);
  }

  function updateTimer(time) {
    const formatted = DagensRound.formatTime(time);
    if (timer.textContent !== formatted) timer.textContent = formatted;
  }

  function clearPenalty() {
    clearTimeout(penaltyTimeout);
    extraTime.hidden = true;
    visiblePenalty = 0;
    timeAnnouncement.textContent = '';
  }

  function showPenalty(seconds) {
    const bounds = timer.parentElement.getBoundingClientRect();
    const viewportTop = window.visualViewport?.offsetTop ?? 0;
    const viewportBottom = viewportTop + (window.visualViewport?.height ?? window.innerHeight);
    visiblePenalty += seconds;
    extraTime.textContent = '+' + visiblePenalty + ' s';
    extraTime.hidden = false;
    extraTime.classList.remove('du-time-extra--show');
    const visible = bounds.top >= viewportTop + extraTime.offsetHeight + 4 && bounds.bottom <= viewportBottom;
    extraTime.classList.toggle('du-time-extra--floating', !visible);
    extraTime.classList.add('du-time-extra--show');
    timeAnnouncement.replaceChildren(document.createTextNode(visiblePenalty + ' sekund i tillegg'));
    clearTimeout(penaltyTimeout);
    penaltyTimeout = setTimeout(clearPenalty, 1500);
  }

  function setProgress(index, count, time, results = []) {
    top.hidden = index === null;
    if (index === null) clearPenalty();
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

  function intro(app, help, start, example) {
    const heading = stepTitle(app, true);
    const instructions = el('p', 'vp-prose du-help', help);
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
    const guide = example.kind === 'sudoku' && DagensPuzzles.sudokuGuide(example);
    show(...[instructions, guide, actions, practice].filter(Boolean));
    return heading;
  }

  function arena(app, kind, hint, skip) {
    const heading = stepTitle(app);
    const task = el('div', 'du-task');
    task.dataset.kind = kind;
    const actions = el('div', 'du-actions');
    const feedback = el('p', 'du-message');
    feedback.setAttribute('role', 'status');
    const hintButton = button('Hint · +' + DagensRound.HINT + ' s', hint, 'tool');
    const skipButton = button(skip.label + ' · +' + skip.cost + ' s', skip.activate, 'quiet');
    actions.append(hintButton, skipButton);
    show(task, feedback, actions);
    return { heading, task, actions, hintButton, feedback };
  }

  function outcomeLabel(task, result) {
    const total = DagensRound.questionsFor(task).length;
    const solved = result.detail?.solved ?? result.detail?.outcomes?.filter(outcome => outcome === 'correct').length;
    if (total > 1 && (solved != null || result.outcome === 'correct')) {
      return (solved ?? total) + ' av ' + total + ' løyste';
    }
    return { correct: 'Løyst', skipped: 'Hoppa over', wrong: 'Bom' }[result.outcome];
  }

  function sources(task) {
    const links = el('div', 'du-source-links');
    const seen = new Set();
    for (const question of DagensRound.questionsFor(task)) {
      const credit = question.credit ?? question.source;
      const url = credit?.source ?? credit?.url;
      if (typeof url !== 'string' || !url.startsWith('https://') || seen.has(url)) continue;
      seen.add(url);
      const label = question.credit ? 'Flaggkjelde for ' + question.answer : credit.publisher || 'Nyheitskjelde';
      const link = el('a', '', label);
      link.href = url;
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
      links.append(link);
    }
    return links.childElementCount ? links : null;
  }

  function feedback(app, task, result, final, advance) {
    const heading = stepTitle(app);
    const { outcome } = result;
    const notice = el('div', 'vp-notice du-feedback ' + (outcome === 'correct' ? 'vp-notice--success' : 'vp-notice--warning'));
    const badge = el('span', 'vp-notice-icon');
    badge.append(icon({ correct: 'check', skipped: 'minus', wrong: 'x' }[outcome], 20));
    notice.append(badge, el('p', '', outcomeLabel(task, result)));
    const time = el('div', 'vp-panel vp-panel--plain vp-panel--compact du-step-time');
    const clockText = el('div');
    clockText.append(el('p', '', 'Speltid dette steget'), el('strong', '', DagensRound.formatTime(result.elapsed)));
    if (result.added) clockText.append(el('p', '', '+' + result.added + ' s i tillegg'));
    time.append(icon('clock', 30), clockText);
    const links = sources(task);
    const nodes = [notice, DagensTasks.review(task, result), time];
    if (links) nodes.push(links);
    nodes.push(button(final ? 'Sjå resultatet' : 'Neste steg', advance));
    show(...nodes);
    return heading;
  }

  function rankImage(level, className, lazy = false) {
    const image = el('img', className);
    image.src = new URL('resources/resultat/' + level.image + '.png', DagensCalendar.appRoot);
    image.alt = '';
    image.width = 384;
    image.height = 384;
    image.decoding = 'async';
    if (lazy) image.loading = 'lazy';
    return image;
  }

  function rankPanel(rank) {
    const levels = DagensRound.levels;
    const level = levels[rank];
    const { block, heading } = title('Resultatnivå');
    const art = el('div', 'du-rank-art');
    const artFrame = el('div', 'du-rank-art-frame');
    artFrame.append(icon('timer', 40));
    const announcement = el('span', 'du-sr-only');
    announcement.setAttribute('role', 'status');
    art.append(artFrame, block, announcement);

    const thermometer = el('div', 'du-thermometer');
    const destination = (levels.length - rank - 1) / (levels.length - 1);
    const tube = el('div', 'du-thermometer-tube');
    tube.setAttribute('aria-hidden', 'true');
    const fill = el('span', 'du-thermometer-fill');
    tube.append(fill);
    const scale = el('ol', 'du-rank-scale');
    scale.setAttribute('aria-label', 'Nivå på resultatskalaen');
    const rows = levels.map(entry => {
      const row = el('li', 'du-rank-level');
      row.append(rankImage(entry, 'du-rank-thumb', true), el('span', '', entry.name));
      return row;
    });
    scale.append(...rows);
    thermometer.append(tube, scale);
    const panel = el('section', 'vp-panel vp-panel--plain du-rank-panel');
    panel.setAttribute('aria-label', 'Resultatnivå');
    panel.append(art, thermometer);

    function reveal() {
      thermometer.style.setProperty('--du-rank-progress', destination);
      rows[rank].setAttribute('aria-current', 'true');
      rows[rank].append(icon('check', 18));
      hydrateIcons(rows[rank]);
      artFrame.replaceChildren(rankImage(level, 'du-rank-illustration'));
      heading.textContent = level.name;
      announcement.textContent = 'Du fekk nivået ' + level.name + '.';
    }

    function startReveal() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || !fill.animate) {
        reveal();
        return null;
      }
      let animation;
      function animate() {
        const rests = [0, .37, .17, Math.min(1, destination + .27), Math.max(.06, destination - .12), destination];
        animation = fill.animate(rests.map(progress => ({ transform: 'scaleY(' + progress + ')', easing: 'ease-in-out' })), 1550);
        animation.onfinish = reveal;
      }
      if (!global.IntersectionObserver) {
        animate();
        return () => animation?.cancel();
      }
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.intersectionRatio >= 0.25)) return;
        observer.disconnect();
        animate();
      }, { threshold: 0.25 });
      observer.observe(thermometer);
      return () => {
        observer.disconnect();
        animation?.cancel();
      };
    }

    return { panel, heading, startReveal };
  }

  function result(run, summary, apps, openToday) {
    const finalTime = el('div', 'vp-panel vp-panel--soft du-final-time');
    const grain = el('div', 'vp-decor vp-decor--grain');
    grain.setAttribute('aria-hidden', 'true');
    const finalContent = el('div', 'vp-content du-final-time-content');
    const label = el('p', '', 'Sluttid');
    label.prepend(icon('clock', 26));
    finalContent.append(label, el('strong', '', DagensRound.formatTime(summary.total)));
    finalTime.append(grain, finalContent);
    const { panel, heading, startReveal } = rankPanel(summary.rank);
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
    for (const [index, item] of run.results.entries()) {
      const app = apps.get(item.kind);
      const row = el('li', 'vp-panel vp-panel--plain vp-panel--compact du-result-step');
      const copy = el('div', 'du-result-copy');
      const name = el(app.href ? 'a' : 'span', 'du-app-name', app.name);
      if (app.href) name.href = app.href;
      copy.append(name, el('span', '', outcomeLabel(run.tasks[index], item)));
      row.append(logo(app), copy, el('span', 'du-result-step-time', DagensRound.formatTime(item.elapsed)
        + (item.added ? ' · +' + item.added + ' s' : '')));
      links.append(row);
    }
    const home = el('a', 'vp-button vp-button--tool', 'Til framsida');
    home.href = new URL('../', DagensCalendar.appRoot);
    const solved = el('p', 'du-solved', summary.solved + ' av ' + run.tasks.length + ' steg løyste.');
    tomorrowMessage = el('span', '', ' Neste utfordring kjem ved midnatt.');
    solved.append(tomorrowMessage);
    nextDayButton = button('Opne dagens utfordring', openToday);
    setNewDay(run.date !== DagensCalendar.today());
    const actions = el('div', 'du-actions');
    actions.append(nextDayButton, home);
    show(finalTime, panel, metrics, solved, links, actions);
    stopRank = startReveal();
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

  global.DagensView = { setRound, updateTimer, showPenalty, setProgress, intro, closeExample, arena, feedback, result, setNewDay, problem };
})(globalThis);
