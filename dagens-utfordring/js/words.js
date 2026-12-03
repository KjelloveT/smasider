(function (global) {
  'use strict';

  const { el } = Vy;
  const normal = (value, size) => value.normalize('NFC').toLowerCase().replace(/[^a-zæøå]/g, '').slice(0, size);
  const letters = value => value.toLocaleUpperCase('nn-NO');

  function entry(parent, size, callback) {
    const form = el('form', 'du-entry');
    const label = el('label', 'vp-field du-word-field');
    label.append(el('span', 'du-sr-only', 'Skriv ordet'));
    const input = el('input', 'vp-input du-word-input');
    input.autocomplete = 'off';
    input.autocapitalize = 'off';
    input.spellcheck = false;
    input.maxLength = size;
    input.required = true;
    input.minLength = size;
    label.append(input);
    form.append(label);
    if (callback) {
      const submit = el('button', 'vp-button vp-button--primary', 'Svar');
      submit.type = 'submit';
      form.append(submit);
    }
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (input.value.length === size) callback?.(input.value);
    });
    parent.append(form);
    return input;
  }

  function showLetter(row, letter, state) {
    const cell = el('span', 'du-letter');
    if (state) cell.dataset.mark = state;
    cell.append(el('span', '', letter));
    if (state) {
      const marks = {
        correct: ['✓', 'rett plass'], present: ['•', 'annan plass'],
        absent: ['×', 'finst ikkje her'], wrong: ['×', 'galen plass']
      };
      const icon = el('small', '', marks[state][0]);
      icon.setAttribute('aria-hidden', 'true');
      cell.append(icon, el('span', 'du-sr-only', ' ' + marks[state][1]));
    }
    row.append(cell);
  }

  function duldord(task, host, api) {
    const board = el('div', 'du-word-board');
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', 'Fire tidlegare gjett');
    for (const [i, guess] of task.guesses.entries()) {
      const row = el('div', 'du-letter-row');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', 'Gjett ' + (i + 1));
      DuldordState.scoreGuess(guess, task.answer).forEach((mark, index) => showLetter(row, letters(guess[index]), mark));
      board.append(row);
    }
    const row = el('div', 'du-letter-row du-letter-row--answer');
    row.setAttribute('aria-hidden', 'true');
    board.append(row);
    host.append(board, el('p', 'du-legend', '✓ Rett plass · • Annan plass · × Bokstaven passar ikkje'));
    const control = typedWord(task.answer, row, host, api, 'Rett! Duldordet er ' + letters(task.answer) + '.');
    control.hint = () => {
      const known = new Set(task.guesses.flatMap(guess =>
        DuldordState.scoreGuess(guess, task.answer).flatMap((mark, index) => mark === 'correct' ? [index] : [])));
      const i = [...task.answer].findIndex((_, index) => !known.has(index));
      return i < 0 ? 'Sjå etter alle rutene med hake.' : 'Bokstav ' + (i + 1) + ' er ' + letters(task.answer[i]) + '.';
    };
    return control;
  }

  function ordsmia(task, host, api) {
    const words = DagensRound.questionsFor(task);
    const saved = api.state.draft;
    let progress = typeof saved === 'string' ? { index: 0, word: saved } : (saved ?? { index: 0, word: '' });
    const position = el('p', 'du-question-position');
    position.setAttribute('role', 'status');
    if (words.length > 1) host.append(position);
    const question = el('div', 'du-question');
    host.append(question);
    let input;
    const focus = () => input.focus({ preventScroll: true });

    function draw() {
      const { answer, letters: jumbled } = words[progress.index];
      if (words.length > 1) position.textContent = 'Ord ' + (progress.index + 1) + ' av ' + words.length;
      const row = el('div', 'du-letter-row');
      for (const letter of jumbled) showLetter(row, letters(letter));
      question.replaceChildren(row);
      input = entry(question, answer.length, value => {
        if (value !== answer) {
          progress = { ...progress, word: '' };
          api.edit(progress, DagensRound.RETRY, 'Prøv eit anna ord. +10 sekund.');
          input.value = '';
          focus();
          return;
        }
        if (progress.index + 1 === words.length) {
          api.finish('correct', words.length === 1 ? 'Rett! Ordet er ' + letters(answer) + '.' : 'Du fann begge orda.');
          return;
        }
        progress = { index: progress.index + 1, word: '' };
        api.edit(progress, 0, '');
        draw();
        focus();
      });
      input.value = progress.word;
      input.addEventListener('input', () => {
        input.value = normal(input.value, answer.length);
        progress = { ...progress, word: input.value };
        api.edit(progress);
      });
    }

    draw();
    return { focus, hint: () => 'Ordet tek til med ' + letters(words[progress.index].answer[0]) + '.' };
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

  function typedWord(answer, row, host, api, success) {
    const input = entry(host, answer.length);
    input.value = api.state.draft || '';

    function paint() {
      row.replaceChildren();
      [...answer].forEach((letter, index) => {
        const typed = input.value[index];
        showLetter(row, typed ? letters(typed) : '·', typed && (typed === letter ? 'correct' : 'wrong'));
      });
    }

    function finishIfSolved() {
      if (input.value === answer) api.finish('correct', success);
    }

    function change() {
      const value = normal(input.value, answer.length);
      const added = DagensRound.LETTER_MISS * insertedErrors(api.state.draft || '', value, answer);
      if (input.value !== value) input.value = value;
      api.edit(value, added, added ? 'Galen bokstav. +' + added + ' sekund.' : '');
      paint();
      finishIfSolved();
    }

    input.addEventListener('input', event => {
      if (!event.isComposing) change();
    });
    input.addEventListener('compositionend', change);
    paint();
    return {
      focus: () => input.focus({ preventScroll: true }),
      resume: finishIfSolved,
      hint: () => {
        const index = [...answer].findIndex((letter, i) => letter !== input.value[i]);
        return 'Bokstav ' + (index + 1) + ' er ' + letters(answer[index]) + '.';
      }
    };
  }

  function ordaklok(task, host, api) {
    const row = el('div', 'du-letter-row');
    row.setAttribute('aria-hidden', 'true');
    host.append(el('p', 'du-prompt', task.prompt), row);
    return typedWord(task.answer, row, host, api, 'Rett! Det engelske ordet er ' + task.answer + '.');
  }

  global.DagensWords = { duldord, ordsmia, ordaklok, insertedErrors };
})(globalThis);
