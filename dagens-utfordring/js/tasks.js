(function (global) {
  'use strict';

  const { el } = Vy;
  const info = {
    tidvis: { pace: 12, skip: 30, help: 'Les av urskiva. Vel rett klokkeslett mellom fire alternativ.' },
    ordaklok: { pace: 25, skip: 50, help: 'Skriv det engelske ordet. Du ser straks om kvar bokstav er rett. Ein galen bokstav kostar 5 sekund.' },
    duldord: { pace: 43, skip: 70, help: 'Fire gjett er alt utfylte. Bruk fargane og merka for å finne det einaste ordet som passar. Du har éi rad att.' },
    ordsmia: { pace: 32, skip: 55, help: 'Stokk om bokstavane. Bruk alle éin gong for å finne det eine ordet som passar.' },
    sudoku: { pace: 85, skip: 110, help: 'Set tala 1 til 4 éin gong i kvar rad og kolonne. Rekneteiknet i eit bur viser korleis du kjem fram til måltalet i buret. Bruk det største talet fyrst ved minus og deling.' },
    talsmia: { pace: 34, skip: 60, help: 'Dra ei talbrikke til kvar tom plass, eller vel brikka og trykk på plassen. Treff måltalet på éi innsending. Eit svar lenger frå målet kostar meir tid.' },
    vidfaren: { pace: 14, skip: 30, help: 'Sjå på flagget. Vel landet det høyrer til mellom fire alternativ.' },
    frodebrett: { pace: 19, skip: 35, help: 'Les spørsmålet og vel rett svar mellom fire alternativ.' },
    kims: { pace: 28, skip: 50, help: 'Hugs dei ni emojiane. Etter sju sekund blir tre ruter tomme. Då startar klokka. Dra eller vel brikkene og plasser dei i rett rute.' }
  };
  const registryRoot = new URL('../', DagensCalendar.appRoot);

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

  function choices(task, host, api) {
    const list = el('div', 'du-choices');
    let disabled = api.state.draft || [];
    const buttons = task.options.map((option, index) => {
      const button = el('button', 'vp-button vp-button--tool', option);
      button.type = 'button';
      button.addEventListener('click', () => {
        if (option === task.answer) api.finish('correct', 'Rett! ' + task.answer + '.');
        else {
          disabled = [...disabled, index];
          api.edit(disabled, DagensRound.RETRY, 'Prøv eit anna svar. +10 sekund.');
          paint();
          buttons.find(other => !other.disabled)?.focus();
        }
      });
      list.append(button);
      return button;
    });

    function paint() {
      buttons.forEach((button, index) => { button.disabled = disabled.includes(index); });
    }

    host.append(list);
    paint();
    return {
      hint: () => {
        const remove = task.options.flatMap((option, index) =>
          option !== task.answer && !disabled.includes(index) ? [index] : []).slice(0, 2);
        disabled = [...disabled, ...remove];
        paint();
        api.edit(disabled);
        return remove.length ? 'Dei utgråa svara passar ikkje.' : 'Det attverande alternativet er rett.';
      }
    };
  }

  function tidvis(task, host, api) {
    host.append(el('p', 'du-prompt', 'Kva er klokka?'));
    const display = el('div', 'du-clock');
    const { el: svg } = TidvisClock.analog({ ...task.time, size: 200, accent: 'du-hand' });
    const minute = task.time.m / 5 || 12;
    const hour = task.time.h;
    const hourPosition = task.time.m ? 'mellom ' + hour + ' og ' + (hour % 12 + 1) : 'på ' + hour;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Urskive. Den lange visaren står på ' + minute + ', den korte står ' + hourPosition + '.');
    display.append(svg);
    host.append(display);
    return choices(task, host, api);
  }

  function vidfaren(task, host, api) {
    const image = el('img', 'du-flag');
    image.alt = task.alt;
    image.src = new URL(task.image, DagensCalendar.appRoot);
    host.append(el('p', 'du-prompt', 'Kva land har dette flagget?'), image);
    return { ...choices(task, host, api), ready: image.decode() };
  }

  function frodebrett(task, host, api) {
    host.append(el('p', 'du-prompt', task.question));
    return choices(task, host, api);
  }

  function solution(task) {
    if (task.answer) return 'Fasiten er ' + task.answer + '.';
    if (task.kind === 'talsmia') return 'Ei løysing er ' + DagensPuzzles.fillExpression(task.form, task.used) + ' = ' + task.target + '.';
    if (task.kind === 'kims') return 'Dei tre var ' + task.hidden.map(index => task.board[index][1]).join(', ') + ' (frå øvst til nedst og frå venstre til høgre).';
    return 'Fasiten rad for rad er ' + [0, 4, 8, 12].map(index => task.solution.slice(index, index + 4).join(' ')).join(' · ') + '.';
  }

  const handlers = { tidvis, vidfaren, frodebrett, ...DagensWords, ...DagensPuzzles };
  global.DagensTasks = { info, loadApps, solution, mount: (task, host, api) => handlers[task.kind](task, host, api) };
})(globalThis);
