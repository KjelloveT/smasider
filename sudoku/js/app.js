/* Inngangane til dagens brett, fri øving, opplæring og arbeidshefte. */
(function (global, Sudoku) {
  'use strict';
  const get = selector => document.querySelector(selector);
  const play = Sudoku.play.connect(get('#sdk-play'));
  const workbook = Sudoku.workbook.connect(get('#sdk-workbook'), get('#sdk-print-output'));
  const practiceForm = get('#sdk-practice-form');
  const levelSelect = practiceForm.elements.level;
  const picker = get('#sdk-variant-picker');
  const selection = get('#sdk-practice-selection');
  const selectionTitle = get('#sdk-practice-title');
  const resume = get('[data-practice-resume]');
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
  let practice = savedPractice();
  let selected = null;

  dayInput.min = Sudoku.daily.first;

  const learn = Sudoku.learn.connect(get('#sdk-learn'), {
    practice: (puzzle, state, onChange) => play.show(puzzle, { type: 'lesson', onChange }, state),
    example: play.hide,
    finish: () => switchTo('practice', null, true)
  });

  function savedPractice() {
    const record = Sudoku.session.practice();
    return Object.hasOwn(Sudoku.puzzles.variants, record?.puzzle?.variant) ? record : null;
  }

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
    picker.hidden = Boolean(selected);
    selection.hidden = !selected;
    resume.hidden = !practice;
    if (practice) resume.textContent = 'Hald fram med ' + Sudoku.puzzles.label(practice.puzzle);
    const ready = selected && selected === practice?.puzzle.variant;
    const titleWasFocused = document.activeElement === selectionTitle;
    selectionTitle.hidden = Boolean(ready);
    if (ready) {
      play.show(practice.puzzle, { type: 'practice' }, practice.state);
      if (titleWasFocused) levelSelect.focus({ preventScroll: true });
    } else play.hide();
  }

  function pickerView(focus = false) {
    if (generateButton.disabled) Sudoku.jobs.cancel();
    if (selected) practice = savedPractice() || practice;
    selected = null;
    showPractice();
    if (focus) get('#sdk-picker-title').focus();
  }

  function choose(variant) {
    if (generateButton.disabled) Sudoku.jobs.cancel();
    selected = variant;
    const resumeBoard = practice?.puzzle.variant === variant;
    Sudoku.settings.setLevels(practiceForm, variant, resumeBoard ? practice.puzzle.level : 'easy',
      resumeBoard && Boolean(practice.puzzle.hideOperation));
    practiceStatus.textContent = '';
    selectionTitle.textContent = Sudoku.puzzles.label({ variant });
    showPractice();
    (resumeBoard ? levelSelect : selectionTitle).focus();
    if (!resumeBoard) newPractice();
  }

  function switchTo(next, chapter, focus = false) {
    if (mode === 'practice' && next !== 'practice') practice = savedPractice() || practice;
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
    } else if (next === 'practice') pickerView(focus);
    else if (next === 'learn') learn.open(chapter, focus);
    else play.hide();
  }

  function newPractice() {
    if (!selected) return;
    const kicked = Sudoku.jobs.start({
      variant: selected, level: levelSelect.value, amount: 1,
      hideOperation: practiceForm.elements.hideOperation.checked,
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
      else if (mode === 'practice' && selected) pickerView(true);
    });
  }
  Sudoku.variantCards.connect(get('.sdk-variant-grid'), choose);
  resume.addEventListener('click', () => { if (practice) choose(practice.puzzle.variant); });
  get('[data-practice-back]').addEventListener('click', () => pickerView(true));
  get('[data-practice-learn]').addEventListener('click', () => switchTo('learn', selected, true));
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
  switchTo('daily');
})(globalThis, globalThis.Sudoku);
