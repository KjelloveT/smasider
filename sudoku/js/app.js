/* Inngangane til dagens brett, fri øving, opplæring og arbeidshefte. */
(function (global, Sudoku) {
  'use strict';
  const launch = DagensSamling.route('sudoku', 'mathdoku');
  global.addEventListener('hashchange', () => {
    const next = DagensSamling.route('sudoku', 'mathdoku');
    if ((launch || next) && (next?.id !== launch?.id || next?.date !== launch?.date)) location.reload();
  });
  if (launch) {
    DagensSamling.navigation(launch, document.querySelector('main'));
    if (!launch.current) return;
  }
  const get = selector => document.querySelector(selector);
  const share = Sudoku.sharing.connect(get('#sdk-share-dialog'));
  const play = Sudoku.play.connect(get('#sdk-play'), share);
  const workbook = Sudoku.workbook.connect(get('#sdk-workbook'), get('#sdk-print-output'), share);
  const practiceForm = get('#sdk-practice-form');
  const levelSelect = practiceForm.elements.level;
  const picker = get('#sdk-variant-picker');
  const selection = get('#sdk-practice-selection');
  const selectionTitle = get('#sdk-practice-title');
  const resume = get('[data-practice-resume]');
  const sharedResume = get('[data-shared-resume]');
  const shareStatus = get('#sdk-share-status');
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
  let shared = null;
  let shareRequest = null;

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

  function showMath(date) {
    const puzzle = Sudoku.mathDaily.puzzleFor(date);
    if (!puzzle) { play.noDailyPuzzle(); return; }
    dayCaption.textContent = 'Dagens Mathdoku · ' + Sudoku.daily.label(date);
    dayInput.disabled = true;
    dayInput.value = date;
    todayButton.disabled = true;
    play.show(puzzle, { type: 'mathDaily', key: date, dailyId: 'mathdoku', date }, Sudoku.session.mathDay(date));
  }

  function showDaily() {
    if (launch?.id === 'mathdoku' && mode === 'daily' && followToday) { showMath(launch.date); return; }
    const max = day;
    const puzzle = Sudoku.daily.puzzleFor(date);
    dayInput.max = max;
    dayInput.value = puzzle ? date : '';
    todayButton.disabled = followToday && Boolean(dayInput.value);
    dayCaption.textContent = puzzle ? Sudoku.daily.label(date)
      : date < Sudoku.daily.first ? 'Dagsoppgåvene startar ' + Sudoku.daily.label(Sudoku.daily.first) + '.'
        : 'Dagens oppgåve ligg utanfor banken. Vel ein dag i arkivet.';
    if (puzzle) play.show(puzzle, { type: 'daily', key: date, dailyId: date === day ? 'sudoku' : null, date }, Sudoku.session.day(date));
    else play.noDailyPuzzle();
  }

  function refreshDate() {
    const now = Sudoku.daily.today();
    if (day === now) return;
    day = now;
    if (followToday && !launch) date = day;
    if (mode === 'daily') showDaily();
  }

  function showPractice() {
    picker.hidden = Boolean(selected);
    selection.hidden = !selected;
    resume.hidden = !practice;
    sharedResume.hidden = !Sudoku.session.latestShared();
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
    shareRequest?.abort();
    shareRequest = null;
    shareStatus.hidden = true;
    if (mode === 'shared' && next !== 'shared') forgetShareEntry();
    if (mode === 'practice' && next !== 'practice') practice = savedPractice() || practice;
    if (mode === 'workbook' && next !== 'workbook') workbook.closePreview();
    mode = next;
    for (const pane of document.querySelectorAll('[data-screen]')) pane.hidden = pane.dataset.screen !== next;
    for (const button of document.querySelectorAll('[data-route]')) {
      button.setAttribute('aria-pressed', button.dataset.route === (next === 'shared' ? 'practice' : next));
    }
    if (next === 'daily') {
      day = Sudoku.daily.today();
      if (followToday) date = day;
      showDaily();
    } else if (next === 'practice') pickerView(focus);
    else if (next === 'learn') learn.open(chapter, focus);
    else if (next === 'shared') {
      play.show(shared.puzzle, { type: 'shared', key: shared.key }, shared.state);
      if (focus) get('[data-puzzle-title]').focus({ preventScroll: true });
    } else play.hide();
  }

  function forgetShareEntry() {
    const state = global.history.state;
    if (!state?.sudokuShare) return;
    const { sudokuShare, ...rest } = state;
    global.history.replaceState(rest, '');
  }

  function showShared(key, record, focus = false) {
    shared = { ...record, key };
    const { history, location } = global;
    history.replaceState({ ...history.state, sudokuShare: key }, '', location.pathname + location.search);
    switchTo('shared', null, focus);
  }

  async function openSharedHash() {
    const hash = global.location.hash;
    shareRequest?.abort();
    shareRequest = null;
    shareStatus.hidden = true;
    if (!Sudoku.share.matches(hash)) return;
    const request = new AbortController();
    shareRequest = request;
    shareStatus.hidden = false;
    shareStatus.textContent = 'Opnar den delte oppgåva …';
    const puzzle = await Sudoku.sharing.receive(hash, request.signal);
    if (request.signal.aborted || global.location.hash !== hash) return;
    shareRequest = null;
    if (!puzzle) {
      shareStatus.textContent = 'Denne delingslenkja kunne ikkje opnast.';
      return;
    }
    const key = global.Vy.uuid('sudoku');
    const state = Sudoku.session.initialState(puzzle);
    Sudoku.session.remember({ type: 'shared', key }, puzzle, state);
    showShared(key, { puzzle, state }, true);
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
  sharedResume.addEventListener('click', () => {
    const key = Sudoku.session.latestShared();
    const record = Sudoku.session.shared(key);
    if (record) showShared(key, record, true);
  });
  get('[data-share-back]').addEventListener('click', () => switchTo('practice', null, true));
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
  global.addEventListener('hashchange', openSharedHash);
  const key = global.history.state?.sudokuShare;
  const saved = !launch && !Sudoku.share.matches(global.location.hash) && Sudoku.session.shared(key);
  const source = !launch && global.location.hash.startsWith('#hefte-') && Sudoku.cappy.parse(global.location.hash.slice(7));
  if (source) {
    switchTo('workbook');
    workbook.importBoard(source);
  } else if (saved) showShared(key, saved);
  else {
    switchTo('daily');
    openSharedHash();
  }
})(globalThis, globalThis.Sudoku);
