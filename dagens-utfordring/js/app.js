(function () {
  'use strict';

  const calendar = DagensCalendar;
  const round = DagensRound;
  const view = DagensView;
  const tasks = DagensTasks;
  const launch = DagensSamling.route('vyrderunden');
  if (launch) {
    DagensSamling.navigation(launch, document.querySelector('main'));
    if (!launch.current) return;
  }
  let bank, extra, apps, news, newsDate, date, daily, run;
  let booting = false;
  let requesting = false;
  let retryLease = false;
  let holding = false;
  let release;
  let activeSince = null;
  let mounted = null;
  let generation = 0;
  let rollover = false;
  let finishedDateLeft = null;

  function elapsed() {
    return run.step.elapsed + (activeSince === null ? 0 : performance.now() - activeSince);
  }

  function checkpoint() {
    if (activeSince === null) return;
    const now = performance.now();
    run.step.elapsed += now - activeSince;
    activeSince = now;
  }

  function save() {
    if (!navigator.locks?.request && run.revision) {
      const latest = round.read(run.date);
      if (!latest || latest.revision !== run.revision) {
        enter();
        return false;
      }
    }
    run.revision++;
    if (round.write(run)) {
      if (run.results.length === run.tasks.length && run.results.some(result => result.outcome !== 'skipped' || result.detail?.outcomes?.includes('correct'))) {
        const total = round.totals(run);
        const time = total.total / 1000;
        const pace = run.tasks.reduce((sum, task) => sum + tasks.referenceTime(task), 0);
        const slower = Math.max(0, Math.ceil((time - pace) / (pace / 5)));
        const score = DagensSamling.score([slower, 'Tida med tidstillegg var ' + Math.ceil(time - pace) + ' sekund over referansetida']);
        DagensSamling.store('vyrderunden', run.date, 'complete', Math.round(time), score);
      } else if (run.results.length) DagensSamling.store('vyrderunden', run.date, 'started');
      return true;
    }
    activeSince = null;
    mounted = null;
    view.problem('Dagsforsøket treng lokal lagring i nettlesaren.', () => location.reload());
    return false;
  }

  function part() {
    const sequence = run?.tasks ?? daily;
    return sequence[Math.min(run?.results.length ?? 0, sequence.length - 1)];
  }

  function updateHint() {
    if (!mounted) return;
    const { actionsReady, control, elements } = mounted;
    elements.hintButton.disabled = !actionsReady || !control.hint();
  }

  function refreshTimer() {
    if (!mounted || activeSince === null) return;
    const time = elapsed();
    const actionsReady = mounted.control.tick?.(time) ?? true;
    if (mounted.actionsReady !== actionsReady) {
      mounted.actionsReady = actionsReady;
      updateHint();
    }
    view.updateTimer(round.totals(run, round.activeTime(mounted.task.kind, time), run.step.added).total);
    if (time - run.step.elapsed >= 1500) {
      checkpoint();
      save();
    }
  }

  function play() {
    const task = part();
    const pace = tasks.info[task.kind];
    const revision = generation;
    const skipLabel = task.kind === 'ordsmia' && round.questionsFor(task).length > 1 ? 'Hopp over ordet' : 'Hopp over';
    const elements = view.arena(apps.get(task.kind), task.kind, getHint, { cost: pace.skip, activate: skip, label: skipLabel });
    elements.actions.hidden = true;
    elements.task.inert = true;
    elements.feedback.textContent = run.step.message;
    const current = run.step;

    function allowed() {
      return holding && generation === revision && activeSince !== null;
    }

    function edit(draft, added = 0, message) {
      if (!allowed()) return;
      checkpoint();
      current.draft = draft;
      current.added += added;
      if (message !== undefined) current.message = message;
      if (!save()) return;
      if (elements.feedback.textContent !== current.message) elements.feedback.textContent = current.message;
      refreshTimer();
      updateHint();
      if (added) view.showPenalty(added);
    }

    function finish(outcome, message, extra = 0, detail) {
      if (!allowed()) return;
      checkpoint();
      activeSince = null;
      round.finish(run, outcome, message, extra, detail);
      if (!save()) return;
      render();
      if (extra) view.showPenalty(extra);
    }

    function getHint() {
      if (!allowed() || elements.hintButton.disabled) return;
      const hint = control.hint();
      if (!hint) return;
      if (hint.key) current.hints = [...(current.hints ?? []), hint.key];
      hint.reveal?.();
      edit(hint.draft ?? current.draft, round.HINT, hint.text);
    }

    function skip() {
      if (!allowed()) return;
      if (control.skip) control.skip(pace.skip);
      else finish('skipped', '', pace.skip);
    }

    const control = tasks.mount(task, elements.task, { state: current, edit, finish });
    mounted = { control, elements, task };
    if (control.ready) elements.feedback.textContent = 'Hentar flagget …';

    Promise.resolve(control.ready).then(() => {
      if (!holding || generation !== revision || document.hidden) return;
      elements.actions.hidden = false;
      elements.task.inert = false;
      elements.feedback.textContent = current.message;
      if (control.focus && matchMedia('(pointer: fine)').matches) control.focus();
      else focus(elements.heading);
      activeSince = performance.now();
      refreshTimer();
      control.resume?.();
    }, () => {
      if (!holding || generation !== revision) return;
      focus(view.problem('Flagget kunne ikkje lastast.', render));
    });
  }

  function focus(node) {
    node?.focus({ preventScroll: true });
  }

  function start() {
    if (!holding || rollover) return;
    if (!run && calendar.today() !== date) {
      changeDate();
      return;
    }
    if (!run) {
      run = round.read(date) ?? round.create(date, daily);
      if (run.phase !== 'intro') {
        render();
        return;
      }
    }
    round.begin(run);
    if (!save()) return;
    render();
    window.scrollTo(0, 0);
  }

  function advance() {
    if (!holding || run.phase !== 'feedback') return;
    round.next(run);
    if (!save()) return;
    render();
    if (run.phase === 'intro') window.scrollTo(0, 0);
  }

  function render() {
    generation++;
    mounted = null;
    activeSince = null;
    const phase = run?.phase ?? 'intro';
    const count = run?.results.length ?? 0;
    view.setRound(date, Boolean(run));
    if (phase === 'result') {
      const pace = run.tasks.reduce((sum, task) => sum + tasks.referenceTime(task), 0);
      view.setProgress(null, 0, 0);
      focus(view.result(run, round.result(run, pace), apps, refreshDate));
      window.scrollTo(0, 0);
      return;
    }
    const index = phase === 'feedback' ? count - 1 : count;
    const current = run?.step;
    const playing = current ? round.activeTime(part().kind, current.elapsed) : 0;
    view.setProgress(index, daily.length, round.totals(run, playing, current?.added).total, run?.results);
    if (phase === 'feedback') {
      const task = run.tasks[index];
      focus(view.feedback(apps.get(task.kind), task, run.results[index], count === daily.length, advance));
    } else if (phase === 'task') {
      play();
    } else {
      const task = part();
      const example = { ...bank.examples[task.kind], kind: task.kind };
      focus(view.intro(apps.get(task.kind), tasks.info[task.kind].help, start, example));
    }
  }

  function enter() {
    const today = calendar.today();
    const stored = round.read(launch?.date);
    // Keep the saved snapshot across reloads, including the last feedback screen.
    run = stored?.phase === 'result' && stored.date === finishedDateLeft ? null : stored;
    date = run?.date ?? today;
    if (VyrdepilStorage.getStatus().mode !== 'persistent') {
      focus(view.problem('Dagsforsøket treng lokal lagring i nettlesaren.', () => location.reload()));
      return;
    }
    if (!run && newsDate !== today) {
      refreshDate();
      return;
    }
    if (!run && news === null && date < DagensSchedule.v3Start) {
      focus(view.problem('Klarte ikkje å hente oppgåvesettet for i dag.', refreshDate));
      return;
    }
    daily = run?.tasks ?? DagensSchedule.schedule(date, bank, news, extra);
    render();
  }

  function acquire() {
    if (holding || document.hidden || !bank || !apps) return;
    if (requesting) {
      retryLease = true;
      return;
    }
    if (!navigator.locks?.request) {
      holding = true;
      enter();
      return;
    }
    requesting = true;
    navigator.locks.request(round.APP, { ifAvailable: true }, lock => {
      if (document.hidden) return;
      if (!lock) {
        focus(view.problem('Utfordringa er open i ei anna fane.', acquire));
        return;
      }
      return new Promise(resolve => {
        release = resolve;
        holding = true;
        enter();
      });
    }).catch(() => {
      focus(view.problem('Klarte ikkje å opne dagsforsøket.', acquire));
    }).finally(() => {
      requesting = false;
      if (retryLease) {
        retryLease = false;
        acquire();
      }
    });
  }

  function suspend() {
    if (!holding) return;
    view.closeExample();
    if (activeSince !== null) {
      checkpoint();
      activeSince = null;
      save();
    }
    holding = false;
    generation++;
    release?.();
    release = null;
  }

  async function refreshDate() {
    if (rollover || !holding) return;
    rollover = true;
    const requestedDate = calendar.today();
    news = requestedDate < DagensSchedule.v3Start ? await calendar.loadNews(true) : {};
    newsDate = requestedDate;
    rollover = false;
    if (!holding) return;
    if (news === null && requestedDate < DagensSchedule.v3Start) {
      focus(view.problem('Klarte ikkje å hente oppgåvesettet for i dag.', refreshDate));
      return;
    }
    if (run?.phase === 'result') finishedDateLeft = run.date;
    enter();
  }

  function changeDate() {
    if (date === calendar.today()) return;
    if (run?.phase === 'result') view.setNewDay(true);
    else if (!run && news !== null) refreshDate();
  }

  async function boot() {
    if (booting) return;
    booting = true;
    try {
      newsDate = calendar.today();
      [bank, extra, apps, news] = await Promise.all([
        fetch(new URL('data/oppgavebank.json?v=3', calendar.appRoot)).then(response => {
          if (!response.ok) throw Error('Oppgåvebanken kunne ikkje lastast.');
          return response.json();
        }),
        fetch(new URL('data/tillegg-v2.json', calendar.appRoot)).then(response => {
          if (!response.ok) throw Error('Tilleggsbanken kunne ikkje lastast.');
          return response.json();
        }),
        tasks.loadApps(),
        newsDate < DagensSchedule.v3Start ? calendar.loadNews() : {}
      ]);
      acquire();
    } catch {
      focus(view.problem('Dagens oppgåver kunne ikkje lastast.', boot));
    } finally {
      booting = false;
    }
  }

  window.setInterval(refreshTimer, 125);
  window.setInterval(changeDate, 2000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
    else acquire();
  });
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', acquire);
  boot();
})();
