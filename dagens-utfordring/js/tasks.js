(function (global) {
  'use strict';

  const { el } = Vy;
  const info = {
    tidvis: { pace: 12, additionalPace: 6, skip: 30, help: 'Les av urskiva og vel rett klokkeslett blant dei fire alternativa.' },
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
    let progress = Array.isArray(saved) ? { index: 0, disabled: saved } : (saved ?? { index: 0, disabled: [] });
    const position = el('p', 'du-question-position');
    position.setAttribute('role', 'status');
    const questionView = el('div', 'du-question');
    let buttons;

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
          if (option === question.answer) {
            if (progress.index + 1 === questions.length) {
              api.finish('correct', '');
              return;
            }
            progress = { index: progress.index + 1, disabled: [] };
            api.edit(progress, 0, '');
            draw(true);
            return;
          }
          progress = { ...progress, disabled: [...progress.disabled, optionIndex] };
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
      buttons.forEach((button, index) => { button.disabled = progress.disabled.includes(index); });
    }

    if (questions.length > 1) host.append(position);
    host.append(questionView);
    draw();
    return {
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
    const hour = time.h;
    const hourPosition = time.m ? 'mellom ' + hour + ' og ' + (hour % 12 + 1) : 'på ' + hour;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Urskive. Den lange visaren står på ' + minute + ', den korte står ' + hourPosition + '.');
    display.append(svg);
    return display;
  }

  function tidvis(task, host, api) {
    return choices(task, host, api, question => [el('p', 'du-prompt', 'Kva er klokka?'), clockFace(question)]);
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

  function review(task, result) {
    const { kind } = task;
    if (['duldord', 'ordaklok', 'ordsmia'].includes(kind)) return DagensWords.review(task, result);
    if (['kims', 'talsmia', 'sudoku'].includes(kind)) return DagensPuzzles.review(task, result);
    const group = el('div', 'du-review-choices');
    group.dataset.kind = kind;
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Fasit');
    for (const question of questionsFor(task)) {
      const card = el('div', 'vp-panel vp-panel--plain vp-panel--compact du-review-choice');
      const illustration = kind === 'tidvis' ? clockFace(question)
        : kind === 'vidfaren' ? flag(question) : el('p', '', question.question);
      const answer = el('p', 'du-review-answer', question.answer);
      const mark = el('span');
      mark.dataset.icon = 'check';
      mark.setAttribute('aria-hidden', 'true');
      answer.prepend(mark);
      card.append(illustration, answer);
      group.append(card);
    }
    return group;
  }

  const handlers = { tidvis, vidfaren, frodebrett, ...DagensWords, ...DagensPuzzles };
  global.DagensTasks = { info, loadApps, referenceTime, review, mount: (task, host, api) => handlers[task.kind](task, host, api) };
})(globalThis);
