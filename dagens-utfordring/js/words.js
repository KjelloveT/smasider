(function (global) {
  'use strict';

  const { el } = Vy;
  const { entry, letter, letters } = DagensWordInput;

  function answerCells(answer, word, hints, scope, check = false) {
    return Array.from(answer, (expected, index) => {
      const typed = word[index];
      if (typed) return [typed, check ? (typed === expected ? 'correct' : 'wrong') : null];
      return hints?.includes(scope + ':' + index) ? [expected, 'hint'] : [''];
    });
  }

  function letterHints(answer, api, scope, paint, canReveal = () => true) {
    return () => {
      const candidates = Array.from(answer).flatMap((character, index) => canReveal(index)
        ? [[index, 'Bokstav ' + (index + 1) + ' er ' + letters(character) + '.']] : []);
      const hint = DagensRound.nextHint(api.state, scope, candidates);
      return hint && { ...hint, reveal: paint };
    };
  }

  const strength = { wrong: 1, absent: 2, present: 3, correct: 4 };
  function rememberMark(marks, character, mark) {
    if (!marks[character] || strength[marks[character]] < strength[mark]) marks[character] = mark;
  }

  function duldord(task, host, api) {
    const board = el('div', 'du-word-board');
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', 'Fire tidlegare gjett');
    const known = new Set();
    const clues = {};
    for (const [index, guess] of task.guesses.entries()) {
      const row = el('div', 'du-letter-row');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', 'Gjett ' + (index + 1));
      DuldordState.scoreGuess(guess, task.answer).forEach((mark, position) => {
        if (mark === 'correct') known.add(position);
        rememberMark(clues, guess[position], mark);
        row.append(letter(guess[position], mark));
      });
      board.append(row);
    }
    const lines = el('div', 'du-word-lines');
    const { editor, control } = typedWord(task, api, clues, known);
    lines.append(board, editor.form);
    host.append(lines, el('p', 'du-legend', '✓ Rett plass · • Annan plass · × Passar ikkje'), editor.keyboard);
    return control;
  }

  function ordsmia(task, host, api) {
    const words = DagensRound.questionsFor(task);
    const saved = api.state.draft;
    const index = saved?.index ?? 0;
    let progress = {
      index,
      word: typeof saved === 'string' ? saved : (saved?.word ?? ''),
      outcomes: saved?.outcomes ?? Array(index).fill('correct')
    };
    const position = el('p', 'du-question-position');
    position.setAttribute('role', 'status');
    if (words.length > 1) host.append(position);
    const question = el('div', 'du-question');
    host.append(question);
    let editor;
    let paint;
    let hint;

    function advance(outcome, cost = 0) {
      const outcomes = [...progress.outcomes, outcome];
      if (progress.index + 1 === words.length) {
        const solved = outcomes.every(item => item === 'correct');
        api.finish(solved ? 'correct' : 'skipped', '', cost, { outcomes });
        return;
      }
      progress = { index: progress.index + 1, word: '', outcomes };
      draw();
      api.edit(progress, cost, '');
      position.scrollIntoView({ block: 'nearest' });
      if (outcome === 'correct' || matchMedia('(pointer: fine)').matches) editor.focus();
    }

    function draw() {
      const { answer, letters: jumbled } = words[progress.index];
      const scope = 'ordsmia:' + progress.index;
      if (words.length > 1) position.textContent = 'Ord ' + (progress.index + 1) + ' av ' + words.length;
      const row = el('div', 'du-letter-row');
      row.setAttribute('aria-label', 'Bokstavar i uorden');
      editor = entry(answer.length, {
        word: progress.word,
        change: value => {
          if (progress.word === value) return;
          progress = { ...progress, word: value };
          api.edit(progress, 0, '');
          paint();
        },
        answer: value => {
          if (value === answer) {
            advance('correct');
            return;
          }
          progress = { ...progress, word: '' };
          api.edit(progress, DagensRound.RETRY, 'Prøv eit anna ord.');
          editor.clear();
          paint();
          editor.focus();
        }
      });
      paint = () => {
        let unused = progress.word;
        row.replaceChildren(...Array.from(jumbled, character => {
          const found = unused.indexOf(character);
          if (found >= 0) unused = unused.slice(0, found) + unused.slice(found + 1);
          return letter(character, found >= 0 ? 'used' : null);
        }));
        editor.paint(answerCells(answer, progress.word, api.state.hints, scope));
      };
      hint = letterHints(answer, api, scope, paint);
      paint();
      question.replaceChildren(row, editor.form);
    }

    draw();
    return { focus: () => editor.focus(), hint: () => hint(), skip: cost => advance('skipped', cost) };
  }

  function insertedErrors(previous, current, answer) {
    let start = 0;
    while (start < Math.min(previous.length, current.length) && previous[start] === current[start]) start++;
    let end = current.length;
    let oldEnd = previous.length;
    while (end > start && oldEnd > start && current[end - 1] === previous[oldEnd - 1]) {
      end--;
      oldEnd--;
    }
    let errors = 0;
    for (let i = start; i < end; i++) {
      if (current[i] !== answer[i]) errors++;
    }
    return errors;
  }

  function typedWord(task, api, clues = {}, known = new Set()) {
    const { answer, kind } = task;
    const saved = api.state.draft;
    const screenKeyboard = kind === 'duldord';
    let draft = { word: typeof saved === 'string' ? saved : (saved?.word ?? '') };
    if (screenKeyboard) draft.marks = { ...saved?.marks };
    const scope = kind;
    const editor = entry(answer.length, {
      word: draft.word,
      screenKeyboard,
      change
    });

    function paint() {
      const keyMarks = { ...clues };
      if (screenKeyboard) {
        for (const [character, mark] of Object.entries(draft.marks)) rememberMark(keyMarks, character, mark);
      }
      editor.paint(answerCells(answer, draft.word, api.state.hints, scope, true), keyMarks);
    }

    function rememberWord(word) {
      if (!screenKeyboard) return { word };
      const marks = { ...draft.marks };
      Array.from(word).forEach((character, index) => rememberMark(marks, character, character === answer[index] ? 'correct' : 'wrong'));
      return { word, marks };
    }

    function finishIfSolved() {
      if (draft.word === answer) api.finish('correct', '');
    }

    function change(word) {
      if (draft.word === word) return;
      const added = DagensRound.LETTER_MISS * insertedErrors(draft.word, word, answer);
      draft = rememberWord(word);
      api.edit(draft, added, added ? 'Galen bokstav.' : '');
      paint();
      finishIfSolved();
    }

    draft = rememberWord(draft.word);
    paint();
    return {
      editor,
      control: {
        focus: editor.focus,
        resume: finishIfSolved,
        hint: letterHints(answer, api, scope, paint, index => !known.has(index) && draft.word[index] !== answer[index])
      }
    };
  }

  function ordaklok(task, host, api) {
    const { editor, control } = typedWord(task, api);
    const prompt = el('div', 'du-translation');
    prompt.append(el('p', 'du-translation-label', 'Omset til engelsk'), el('p', 'du-prompt', task.prompt));
    host.append(prompt, editor.form);
    return control;
  }

  function review(task, result) {
    const words = DagensRound.questionsFor(task);
    const group = el('div', 'du-review-words');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Fasit');
    for (const [index, question] of words.entries()) {
      if (words.length > 1) {
        const title = el('p', 'du-review-label', 'Ord ' + (index + 1));
        const outcome = result.detail?.outcomes?.[index];
        if (outcome) {
          const mark = el('span');
          mark.dataset.icon = outcome === 'correct' ? 'check' : 'minus';
          mark.setAttribute('role', 'img');
          mark.setAttribute('aria-label', outcome === 'correct' ? 'Løyst' : 'Hoppa over');
          title.prepend(mark);
        }
        group.append(title);
      } else if (task.kind === 'ordaklok') group.append(el('p', 'du-prompt', question.prompt));
      const row = el('div', 'du-letter-row');
      row.setAttribute('aria-label', question.answer);
      for (const character of question.answer) row.append(letter(character, 'correct'));
      group.append(row);
    }
    return group;
  }

  global.DagensWords = { duldord, ordsmia, ordaklok, review, insertedErrors };
})(globalThis);
