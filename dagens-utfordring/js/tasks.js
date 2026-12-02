(function (global) {
  'use strict';

  const { el } = Vy;
  const info = {
    tidvis: { pace: 12, skip: 30, help: [
      'Sjå på den korte visaren for å finne timen. Den lange visaren syner minutta. Frå eitt tal til det neste er det fem minutt.',
      'Vel klokkeslettet som passar. Eit feil svar kostar 10 sekund, og du får prøve att.'
    ] },
    ordaklok: { pace: 25, skip: 50, help: [
      'Omset det norske ordet til engelsk. Du får éi rute per bokstav, og kvar bokstav blir sjekka medan du skriv.',
      'Grønt tyder at bokstaven er rett. Ein raud bokstav kostar 5 sekund. Du kan slette og rette han med ein gong.'
    ] },
    duldord: { pace: 43, skip: 70, help: [
      'Fire gjett er alt utfylte. Ei grøn hake syner rett bokstav på rett plass. Ein gul prikk tyder at bokstaven høyrer heime ein annan stad. Eit grått kryss tyder at ordet ikkje har denne førekomsten av bokstaven.',
      'Samanlikn dei fire radene. Prøv å tenkje ut eit ord som passar med alle merka. Skriv ordet på fem bokstavar og send inn det siste gjettet.'
    ] },
    ordsmia: { pace: 32, skip: 55, help: [
      'Bokstavane høyrer til eitt ord. Tenk deg kvar bokstav på ein ny plass til du kjenner att ordet. Bruk kvar bokstavbrikke éin gong, også når ein bokstav finst fleire gonger.',
      'Skriv heile ordet og trykk Svar. Eit bomskot kostar 10 sekund, og du får prøve att.'
    ] },
    sudoku: { pace: 85, skip: 110, help: [
      'Set tala 1 til 4 éin gong i kvar rad og kolonne. I kvart innramma bur skal tala gje måltalet ved hjelp av rekneteiknet. Til dømes kan eit bur merkt 6 × ha tala 2 og 3.',
      'Bruk det største talet fyrst ved minus og deling. Vel ei rute og skriv eit tal, eller trykk på ein talknapp. Sjekk brettet når alle rutene er fylte.'
    ] },
    talsmia: { pace: 34, skip: 60, help: [
      'Fyll dei tomme plassane med talbrikker. Rekneteikna og parentesane står klare. Rekn ut det som står i parentesen fyrst, og bruk kvar brikke høgst éin gong.',
      'Dra ei brikke, eller vel henne og trykk på plassen. Du får éi innsending. Eit svar lenger frå måltalet kostar fleire sekund.'
    ] },
    vidfaren: { pace: 14, skip: 30, help: [
      'Sjå etter fargar, striper, krossar eller andre kjenneteikn i flagget. Vel landet flagget høyrer til.',
      'Eit feil svar kostar 10 sekund. Du kan velje eit av dei attverande landa.'
    ] },
    frodebrett: { pace: 19, skip: 35, help: [
      'Les spørsmålet og vel eitt av dei fire svara. Ved eit bomskot blir det svaret grått, og 10 sekund blir lagde til tida.',
      'Vel blant dei attverande svara til du finn fasiten.'
    ] },
    kims: { pace: 28, skip: 50, help: [
      'Du får sju sekund til å hugse kva som ligg i kvar av dei ni rutene. Tre ruter blir så tomme, og klokka startar.',
      'Dra ein emoji til ei tom rute, eller vel emojien og trykk på ruta. Grønt tyder rett plass. Ei raud rute kostar 5 sekund, og du kan flytte eller byte emojien.'
    ] }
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
