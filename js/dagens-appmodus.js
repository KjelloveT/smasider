/* Dagsmodus på dei vanlege appadressene. Reine svarreglar blir delte med fri modus. */
(function () {
  'use strict';
  const daily = DagensSamling;
  const app = document.body.dataset.dailyGame;
  const launch = daily.route(app);
  if (!launch) return;
  const { date } = launch;
  const main = document.querySelector('main');
  const section = document.createElement('section');
  section.className = 'vp-panel vp-panel--plain daily-game';
  const content = document.createElement('div');
  content.className = 'vp-content daily-game-content';
  document.body.setAttribute('data-vp-open-shell', '');
  main.classList.add('daily-active');
  for (const element of main.children) element.hidden = true;
  main.prepend(section);
  section.append(content);
  const title = document.createElement('h1');
  title.className = 'vp-heading';
  title.textContent = 'Dagens ' + daily.games.find(([id]) => id === app)[1];
  content.append(title);
  daily.navigation(launch, main);
  const free = document.createElement('a');
  free.className = 'vp-button vp-button--tool';
  free.href = './';
  free.textContent = 'Til den vanlege spelmenyen';
  content.append(free);
  if (!launch.current) return;

  function append(tag, text, parent = content) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    parent.append(element);
    return element;
  }
  append('p', DagensCalendar.label(date));
  const saved = () => daily.records()[date]?.[app];
  const feedback = append('p', '');
  feedback.setAttribute('role', 'status');
  function answerForm(label, check, answerMode) {
    const form = document.createElement('form');
    form.className = 'daily-answer';
    content.insertBefore(form, feedback);
    const field = append('label', label, form);
    const input = append('input', '', field);
    input.className = 'vp-input';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.maxLength = answerMode === 'word' ? 32 : 90;
    input.required = true;
    const submit = append('button', 'Sjekk svaret', form);
    submit.className = 'vp-button vp-button--primary';
    function change() {
      if (saved()?.status < daily.rank.solved || !saved()) return;
      feedback.textContent = 'Godt jobba! Du har løyst dagens oppgåve.';
      submit.disabled = true;
      input.disabled = true;
    }
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (date !== daily.today()) {
        feedback.textContent = 'Ein ny dag har byrja. Hent dagens oppgåve frå samlinga.';
        return;
      }
      const result = check(input.value);
      if (result.attempted) {
        if (app === 'talsmia' && !result.solved) daily.track(app, date, 'error', input.value.replace(/\s/g, ''));
        daily.store(app, date, result.solved ? 'solved' : 'started', null,
          result.score ?? daily.attemptScore(app, date));
      }
      if (result.solved) {
        submit.disabled = true;
        input.readOnly = true;
      }
      feedback.textContent = result.message;
    });
    addEventListener('storage', change);
    change();
  }

  function showNumbers() {
    const { target, tiles, operators } = DagensOppgaver.numbers(date);
    const prompt = append('p', 'Måltal ' + target);
    prompt.className = 'daily-target';
    const list = append('ul', '');
    list.className = 'daily-tiles';
    tiles.forEach(tile => append('li', tile, list));
    append('p', 'Bruk kvar brikke høgst éin gong. Rekneteikn denne dagen er ' + operators + '. Du kan bruke parentesar.');
    answerForm('Rekneuttrykket ditt', value => {
      const result = Game.parseAndEvaluate(value, tiles);
      if (!result.valid) return { message: result.reason };
      if ((!operators.includes('×') && /[*×]/.test(value)) || (!operators.includes('÷') && /[\/÷]/.test(value))) {
        return { message: 'Bruk rekneteikna som står over talbrikkene.' };
      }
      const solved = result.value === target;
      return { attempted: true, solved, message: solved ? 'Godt jobba! Du trefte måltalet.' : 'Uttrykket gir ' + result.value + '. Prøv å treffe ' + target + '.' };
    }, 'number');
  }

  async function showLetters() {
    const { tiles, minimum } = DagensOppgaver.letters(date);
    append('p', 'Finn eit ord med minst ' + minimum + ' bokstavar. Bruk kvar brikke høgst éin gong.');
    const list = append('ul', '');
    list.className = 'daily-tiles';
    tiles.forEach(tile => append('li', tile.toUpperCase(), list));
    feedback.textContent = 'Lastar ordlista …';
    if (!await Game.loadWordList()) {
      feedback.textContent = 'Ordlista kunne ikkje lastast. Last sida på nytt for å prøve att.';
      return;
    }
    const maximum = Game.findLongestPossibleWords(1, tiles)[0]?.length;
    if (!maximum || maximum < minimum) {
      feedback.textContent = 'Dagens bokstavbrikker kunne ikkje kontrollerast.';
      return;
    }
    feedback.textContent = '';
    answerForm('Ordet ditt', word => {
      const attempt = word.trim().normalize('NFC').toLowerCase();
      const result = Game.validateWord(attempt, tiles);
      if (!result.valid) return { message: result.reason };
      const solved = result.length >= minimum;
      const score = daily.score([10 - Math.round(10 * result.length / maximum),
        'Ordet ditt hadde ' + result.length + ' bokstavar. Lengste moglege ord hadde ' + maximum + '.']);
      return { attempted: true, solved, score, message: solved ? 'Godt jobba! Ordet oppfyller kravet.' : 'Ordet er gyldig. Finn eit med minst ' + minimum + ' bokstavar.' };
    }, 'word');
  }

  async function showCountry() {
    try { await GeoData.load(); } catch {
      feedback.textContent = 'Geografidata kunne ikkje lastast. Last sida på nytt for å prøve att.';
      return;
    }
    const { kind, answer, options, flag } = DagensOppgaver.country(date, GeoData.get, GeoData.countries);
    const mode = GeoData.MODES[kind];
    append('p', mode.blurb);
    const visual = append('div', '');
    if (kind !== 'hovudstad' && answer.capital) {
      const clue = append('details', '');
      append('summary', 'Bruk eit tekstspor', clue);
      append('p', 'Landet har hovudstaden ' + answer.capital + '.', clue);
    }
    visual.className = 'daily-geography';
    if (kind === 'flagg') {
      const image = append('img', '', visual);
      image.src = '../dagens-utfordring/data/flagg/' + flag;
      image.alt = 'Flagget du skal kjenne att';
    } else if (kind === 'omriss') {
      const image = GeoMap.outline(answer);
      image.setAttribute('role', 'img');
      image.setAttribute('aria-label', 'Omrisset av landet du skal kjenne att');
      visual.append(image);
    } else if (kind === 'pin') {
      const image = GeoMap.world({ pin: GeoMap.pinFor(answer) });
      image.setAttribute('role', 'img');
      image.setAttribute('aria-label', 'Verdskart med ein pin for landet du skal kjenne att');
      visual.append(image);
    } else append('strong', mode.prompt(answer), visual);
    const choices = append('div', '');
    choices.className = 'daily-geography-choices';
    const buttons = options.map(option => {
      const button = append('button', option.name, choices);
      button.className = 'vp-button vp-button--tool';
      button.addEventListener('click', () => {
        if (date !== daily.today()) {
          feedback.textContent = 'Ein ny dag har byrja. Hent dagens oppgåve frå samlinga.';
          return;
        }
        if (saved()?.status >= daily.rank.complete) { result(saved().result); return; }
        const correct = option.iso2 === answer.iso2;
        daily.store(app, date, correct ? 'solved' : 'complete', Number(correct),
          daily.score([correct ? 0 : 10, 'Du valde feil land']));
        result(Number(correct));
      });
      return button;
    });
    function result(correct) {
      for (const button of buttons) button.disabled = true;
      feedback.textContent = (correct ? 'Rett! ' : 'Godt forsøk. ') + 'Svaret er ' + answer.name + '.';
    }
    if (saved()?.status >= daily.rank.complete) result(saved().result);
    addEventListener('storage', () => {
      if (saved()?.status >= daily.rank.complete) result(saved().result);
    });
    content.append(feedback);
  }

  if (app === 'talsmia') showNumbers();
  else if (app === 'ordsmia') showLetters();
  else showCountry();
})();
