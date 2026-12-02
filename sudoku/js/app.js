/* Inngangane til dagens brett, fri øving, opplæring og arbeidshefte. */
(function (global, Sudoku) {
  'use strict';
  const get = selector => document.querySelector(selector);
  const play = Sudoku.play.connect(get('#sdk-play'));
  const workbook = Sudoku.workbook.connect(get('#sdk-workbook'), get('#sdk-print-output'));
  const practiceForm = get('#sdk-practice-form');
  const settings = Sudoku.settings.connect(practiceForm);
  const generateButton = get('#sdk-practice-go');
  const cancelButton = get('#sdk-practice-cancel');
  const practiceStatus = get('#sdk-practice-status');
  const dayInput = get('#sdk-archive-date');
  const dayCaption = get('#sdk-date-caption');
  const todayButton = get('#sdk-return-today');
  let day = Sudoku.daily.today();
  let followToday = true;
  let date = day;
  let mode = 'daily';
  let practice = Sudoku.session.practice();

  if (practice?.puzzle && Object.hasOwn(Sudoku.puzzles.variants, practice.puzzle.variant)) {
    settings.set(practice.puzzle.variant, practice.puzzle.level);
  } else practice = null;
  dayInput.min = Sudoku.daily.first;

  function showDaily() {
    const max = day < Sudoku.daily.last ? day : Sudoku.daily.last;
    const puzzle = Sudoku.daily.puzzleFor(date);
    dayInput.max = max;
    dayInput.value = puzzle ? date : '';
    todayButton.disabled = followToday && Boolean(dayInput.value);
    dayCaption.textContent = puzzle ? Sudoku.daily.label(date)
      : date < Sudoku.daily.first ? 'Dagsoppgåvene startar ' + Sudoku.daily.label(Sudoku.daily.first) + '.'
        : 'Dagens oppgåve ligg utanfor banken. Vel ein dag i arkivet.';
    if (puzzle) play.show(puzzle, { type: 'daily', key: date }, Sudoku.session.day(date));
    else play.noDailyPuzzle();
  }

  function refreshDate() {
    const now = Sudoku.daily.today();
    if (day === now) return;
    day = now;
    if (followToday) date = day;
    if (mode === 'daily') showDaily();
  }

  function showPractice() {
    if (practice) play.show(practice.puzzle, { type: 'practice' }, practice.state);
    else play.hide();
  }

  function switchTo(next) {
    if (mode === 'practice' && next !== 'practice') practice = Sudoku.session.practice();
    if (mode === 'workbook' && next !== 'workbook') workbook.closePreview();
    mode = next;
    for (const pane of document.querySelectorAll('[data-screen]')) pane.hidden = pane.dataset.screen !== next;
    for (const button of document.querySelectorAll('[data-route]')) {
      button.setAttribute('aria-pressed', button.dataset.route === next);
    }
    if (next === 'daily') {
      day = Sudoku.daily.today();
      if (followToday) date = day;
      showDaily();
    } else if (next === 'practice') showPractice();
    else play.hide();
  }

  function newPractice() {
    const config = settings.get();
    const kicked = Sudoku.jobs.start({
      ...config, amount: 1,
      excluded: practice?.puzzle ? [Sudoku.puzzles.fingerprint(practice.puzzle)] : [],
      receive(puzzle) {
        const context = { type: 'practice' };
        const state = Sudoku.session.initialState(puzzle);
        practice = { puzzle, state };
        Sudoku.session.remember(context, puzzle, state);
        if (mode === 'practice') showPractice();
      },
      done(type, total) {
        const wasCancelled = document.activeElement === cancelButton;
        generateButton.disabled = false;
        cancelButton.hidden = true;
        practiceStatus.textContent = type === 'cancel' ? 'Stansa.' : total ? 'Oppgåva er klar.'
          : 'Oppgåva kunne ikkje lagast. Prøv att.';
        if (wasCancelled) generateButton.focus();
      }
    });
    practiceStatus.textContent = kicked ? 'Lagar ei oppgåve …' : 'Det blir allereie laga ei oppgåve. Prøv att om litt.';
    if (kicked) {
      generateButton.disabled = true;
      cancelButton.hidden = false;
    }
  }

  for (const button of document.querySelectorAll('[data-route]')) {
    button.addEventListener('click', () => {
      if (button.dataset.route !== mode) switchTo(button.dataset.route);
    });
  }
  practiceForm.addEventListener('submit', event => {
    event.preventDefault();
    newPractice();
  });
  cancelButton.addEventListener('click', Sudoku.jobs.cancel);
  dayInput.addEventListener('change', () => {
    if (dayInput.value > day || !Sudoku.daily.puzzleFor(dayInput.value)) return;
    date = dayInput.value;
    followToday = date === day;
    showDaily();
  });
  todayButton.addEventListener('click', () => {
    date = day = Sudoku.daily.today();
    followToday = true;
    showDaily();
  });
  global.addEventListener('focus', refreshDate);
  document.addEventListener('visibilitychange', refreshDate);
  global.setInterval(refreshDate, 20000);
  Sudoku.guides.connect(get('#sdk-learn'), id => {
    switchTo('practice');
    settings.set(id, 'easy');
    get('#sdk-practice-title').focus();
    newPractice();
  });
  switchTo('daily');
})(globalThis, globalThis.Sudoku);
