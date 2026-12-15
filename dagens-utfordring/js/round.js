(function (global) {
  'use strict';

  const APP = 'dagens-utfordring';
  const STUDY_MS = 7000;
  const HINT = 15;
  const RETRY = 10;
  const KIMS_MISS = 5;
  const LETTER_MISS = 5;
  const levels = Object.freeze([
    { name: 'Pilsnøgg', image: 'pilsnogg' },
    { name: 'Rapp som røyskatten', image: 'royskatt' },
    { name: 'Lett på labben', image: 'labben' },
    { name: 'Med vinden i ryggen', image: 'vinden' },
    { name: 'Stø på stigen', image: 'stigen' },
    { name: 'Godt i siget', image: 'siget' },
    { name: 'Seig som fjellbjørka', image: 'fjellbjorka' },
    { name: 'I sniglefart', image: 'sniglefart' },
    { name: 'Hurtig som ein varde', image: 'varden' }
  ]);
  const timeLimits = [0.55, 0.72, 0.88, 1.04, 1.2, 1.43, 1.67, 1.96];
  const questionsFor = task => task.questions ?? [task];

  function read(date) {
    const run = VyrdepilStorage.getGameState(APP);
    return run?.version === 1 && (date === undefined || run.date === date) && run.tasks?.length === 6
      && Array.isArray(run.results) ? run : null;
  }

  function write(run) {
    VyrdepilStorage.setGameState(APP, run);
    return VyrdepilStorage.getStatus().mode === 'persistent';
  }

  function create(date, tasks) {
    return { version: 1, date, tasks, results: [], step: null, phase: 'intro', revision: 0 };
  }

  function begin(run) {
    if (run.phase !== 'intro' || run.results.length >= run.tasks.length) return;
    run.step = { elapsed: 0, added: 0, hints: [], draft: null, message: '' };
    run.phase = 'task';
  }

  function activeTime(kind, elapsed) {
    return Math.max(0, elapsed - (kind === 'kims' ? STUDY_MS : 0));
  }

  function finish(run, outcome, message, extra = 0, detail) {
    if (run.phase !== 'task') return;
    const task = run.tasks[run.results.length];
    const result = {
      kind: task.kind, outcome, message,
      elapsed: Math.round(activeTime(task.kind, run.step.elapsed)),
      added: run.step.added + extra
    };
    if (detail) result.detail = detail;
    run.results.push(result);
    run.step = null;
    run.phase = 'feedback';
  }

  function next(run) {
    if (run.phase === 'feedback') run.phase = run.results.length === run.tasks.length ? 'result' : 'intro';
  }

  function totals(run, activeElapsed = 0, activeAdded = 0) {
    const done = run?.results || [];
    const elapsed = done.reduce((sum, step) => sum + step.elapsed, activeElapsed);
    const added = done.reduce((sum, step) => sum + step.added, activeAdded);
    return { elapsed, added, total: elapsed + added * 1000 };
  }

  function result(run, benchmark) {
    const time = totals(run);
    const solved = run.results.filter(step => step.outcome === 'correct').length;
    const ratio = time.total / (benchmark * 1000);
    const level = timeLimits.findIndex(limit => ratio <= limit);
    const rank = level < 0 ? levels.length - 1
      : Math.max(solved === run.tasks.length ? 0 : Math.floor(levels.length / 2), level);
    return { ...time, solved, rank };
  }

  function formatTime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function numberPenalty(target, value) {
    return target === value ? 0 : value === null ? 40 : Math.min(40, 10 + Math.ceil(Math.abs(target - value)));
  }

  function nextHint(step, scope, options) {
    for (const [position, text] of options) {
      const key = scope + ':' + position;
      if (step.hints?.includes(key) || (step.hinted && step.message?.startsWith(text + ' +'))) continue;
      return { key, text };
    }
    return null;
  }

  global.DagensRound = {
    APP, STUDY_MS, HINT, RETRY, KIMS_MISS, LETTER_MISS, levels, questionsFor,
    read, write, create, begin, finish, next, activeTime, totals, result, formatTime, numberPenalty, nextHint
  };
})(globalThis);
