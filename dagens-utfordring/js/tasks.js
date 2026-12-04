(function (global) {
  'use strict';

  const { el } = Vy;
  const info = {
    tidvis: { pace: 12, additionalPace: 6, skip: 30, help: 'Les av urskiva og bruk tida på dagen til å velje rett klokkeslett i 24-timarsformat.' },
    ordaklok: { pace: 25, skip: 50, help: 'Skriv det engelske ordet. Du ser med ein gong om kvar bokstav er rett.' },
    duldord: { pace: 43, skip: 70, help: 'Bruk fargane i dei fire gjetta til å finne ordet. Skriv inn bokstavane i den siste rada.' },
    ordsmia: { pace: 32, additionalPace: 22, skip: 55, help: 'Bokstavane står i uorden. Bruk alle bokstavane til å finne og skrive ordet.' },
    sudoku: { pace: 85, skip: 110, help: 'Set inn tala 1 til 4 éin gong i kvar rad og kolonne. Bruk rekneteiknet i kvart bur til å treffe talet i buret.' },
    talsmia: { pace: 34, skip: 60, help: 'Plasser talbrikkene slik at reknestykket gjev måltalet. Du får éi innsending.' },
    vidfaren: { pace: 14, additionalPace: 6, skip: 30, help: 'Du får sjå eit flagg og fire svaralternativ. Vel rett land.' },
    frodebrett: { pace: 19, additionalPace: 10, skip: 35, help: 'Les spørsmålet og vel rett svar blant dei fire alternativa.' },
    kims: { pace: 28, skip: 50, help: 'Hugs dei ni emojiane på sju sekund. Legg dei tre som forsvinn, attende i rette ruter.' }
  };
  const registryRoot = new URL('../', DagensCalendar.appRoot);
  const { questionsFor } = DagensRound;

  function referenceTime(task) {
    const { pace, additionalPace = 0 } = info[task.kind];
    return pace + additionalPace * (questionsFor(task).length - 1);
  }

  async function loadApps() {
    const [design, response] = await Promise.all([
      VyrdepilDesign.loadRegistry(),
      fetch(new URL('json/apps.json', registryRoot))
    ]);
    if (!response.ok) throw Error('Speloversikta kunne ikkje lastast.');
    const { apps } = await response.json();
    const list = new Map([['kims', { name: 'Kims leik', img: new URL(design.logo.files[DagensRound.APP], registryRoot) }]]);
    for (const app of apps) {
      if (!info[app.id]) continue;
      list.set(app.id, {
        name: app.name, href: new URL(app.href, registryRoot),
        img: new URL(design.logo.files[app.id] || app.img, registryRoot)
      });
    }
    return list;
  }

  function choices(task, host, api, stimulus) {
    const questions = questionsFor(task);
    const saved = api.state.draft;
    let progress = { index: 0, disabled: [], wrong: [], ...(Array.isArray(saved) ? { disabled: saved } : saved) };
    const position = el('p', 'du-question-position');
    position.setAttribute('role', 'status');
    const questionView = el('div', 'du-question');
    let buttons;

    function finish(outcome, cost = 0) {
      const solved = outcome === 'correct' ? questions.length : progress.index;
      api.finish(outcome, '', cost, { solved, wrong: progress.wrong });
    }

    function draw(moveFocus = false) {
      const question = questions[progress.index];
      const [prompt, ...illustration] = stimulus(question, progress.index);
      prompt.tabIndex = -1;
      if (questions.length > 1) position.textContent = 'Oppgåve ' + (progress.index + 1) + ' av ' + questions.length;
      const list = el('div', 'du-choices');
      buttons = question.options.map((option, optionIndex) => {
        const button = el('button', 'vp-button vp-button--tool', option);
        button.type = 'button';
        DagensTiles.bindTap(button, () => {
          if (button.disabled) return;
          if (option === question.answer) {
            if (progress.index + 1 === questions.length) {
              finish('correct');
              return;
            }
            progress = { ...progress, index: progress.index + 1, disabled: [] };
            api.edit(progress, 0, '');
            draw(true);
            return;
          }
          const wrong = progress.wrong.slice();
          wrong[progress.index] = [...(wrong[progress.index] ?? []), optionIndex];
          progress = { ...progress, wrong, disabled: [...progress.disabled, optionIndex] };
          api.edit(progress, DagensRound.RETRY, 'Prøv eit anna svar.');
          paint();
          buttons.find(other => !other.disabled)?.focus({ preventScroll: true });
        });
        return button;
      });
      list.append(...buttons);
      questionView.replaceChildren(prompt, ...illustration, list);
      paint();
      if (moveFocus) prompt.focus();
    }

    function paint() {
      const wrong = progress.wrong[progress.index] ?? [];
      buttons.forEach((button, index) => {
        button.disabled = progress.disabled.includes(index);
        button.toggleAttribute('data-wrong', wrong.includes(index));
      });
    }

    if (questions.length > 1) host.append(position);
    host.append(questionView);
    draw();
    return {
      skip: cost => finish('skipped', cost),
      hint: () => {
        const question = questions[progress.index];
        const remove = question.options.flatMap((option, index) =>
          option !== question.answer && !progress.disabled.includes(index) ? [index] : []).slice(0, 2);
        if (!remove.length) return null;
        const draft = { ...progress, disabled: [...progress.disabled, ...remove] };
        return {
          text: 'Dei utgråa svara passar ikkje.', draft,
          reveal: () => {
            progress = draft;
            paint();
          }
        };
      }
    };
  }

  function clockFace({ time }) {
    const display = el('div', 'du-clock');
    const { el: svg } = TidvisClock.analog({ ...time, size: 200, accent: 'du-hand' });
    const minute = time.m / 5 || 12;
    const hour = time.h % 12 || 12;
    const hourPosition = time.m ? 'mellom ' + hour + ' og ' + (hour % 12 + 1) : 'på ' + hour;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Urskive. Den lange visaren står på ' + minute + ', den korte står ' + hourPosition + '.');
    display.append(el('p', 'du-clock-period', time.h < 12 ? 'Før kl. 12' : 'Frå kl. 12'), svg);
    return display;
  }

  function tidvis(task, host, api) {
    return choices(task, host, api, question => [el('p', 'du-prompt', 'Kva er klokka i 24-timarsformat?'), clockFace(question)]);
  }

  function flag(question) {
    const image = el('img', 'du-flag');
    image.alt = question.alt;
    image.src = new URL(question.image, DagensCalendar.appRoot);
    return image;
  }

  function vidfaren(task, host, api) {
    const images = questionsFor(task).map(flag);
    const control = choices(task, host, api, (_, index) => [el('p', 'du-prompt', 'Kva land har dette flagget?'), images[index]]);
    return { ...control, ready: Promise.all(images.map(image => image.decode())) };
  }

  function frodebrett(task, host, api) {
    return choices(task, host, api, question => [el('p', 'du-prompt', question.question)]);
  }

  function reviewMark(name) {
    const mark = el('span');
    mark.dataset.icon = name;
    mark.dataset.iconSize = '16';
    mark.setAttribute('aria-hidden', 'true');
    return mark;
  }

  function review(task, result) {
    const { kind } = task;
    if (['duldord', 'ordaklok', 'ordsmia'].includes(kind)) return DagensWords.review(task, result);
    if (['kims', 'talsmia', 'sudoku'].includes(kind)) return DagensPuzzles.review(task, result);
    const group = el('div', 'du-review-choices');
    group.dataset.kind = kind;
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Fasit');
    const questions = questionsFor(task);
    const solved = result.detail?.solved ?? (result.outcome === 'correct' ? questions.length : 0);
    for (const [index, question] of questions.entries()) {
      const correct = index < solved;
      const card = el('div', 'vp-panel vp-panel--compact du-review-choice ' +
        (correct ? 'vp-panel--soft du-review-choice--solved' : 'vp-panel--plain'));
      const illustration = kind === 'tidvis' ? clockFace(question)
        : kind === 'vidfaren' ? flag(question) : el('p', '', question.question);
      const answer = el('p', 'du-review-answer', correct ? question.answer : 'Fasit – ' + question.answer);
      if (correct) answer.prepend(reviewMark('check'));
      card.append(illustration, answer);
      const misses = result.detail?.wrong?.[index];
      if (misses?.length) {
        const list = el('ul', 'du-review-wrong');
        list.setAttribute('aria-label', 'Feilvala dine');
        for (const option of misses) {
          const item = el('li', '', question.options[option]);
          item.prepend(reviewMark('x'));
          list.append(item);
        }
        card.append(list);
      }
      group.append(card);
    }
    return group;
  }

  const handlers = { tidvis, vidfaren, frodebrett, ...DagensWords, ...DagensPuzzles };
  global.DagensTasks = { info, loadApps, referenceTime, review, mount: (task, host, api) => handlers[task.kind](task, host, api) };
})(globalThis);
