/* Frødebrett — årsfrøder, skilde frå den vekentlege nyheitsfrøda. */
(function (root) {
  'use strict';
  const FB = root.FB;
  const validFile = /^2026-[a-z0-9-]+\.json$/;

  async function read(path) {
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) throw new Error('Kunne ikkje laste årsfrøda.');
    return response.json();
  }

  function readBoard(board) {
    if (board.app !== 'frodebrett' || board.version !== 1
      || board.quiz?.categories?.length !== 6
      || !board.quiz.final
      || !board.quiz.categories.every(category => category.questions?.length === 6)) {
      throw new Error('Ugyldig årsfrøde.');
    }
    for (const category of board.quiz.categories) category.name = FB.categoryTitle(category.name);
    return board.quiz;
  }

  async function show() {
    const status = FB.el('annual-period');
    const list = FB.el('annual-list');
    try {
      const manifest = await read('json/annual/index.json');
      if (manifest.year !== 2026 || !Array.isArray(manifest.boards)) throw Error('Ugyldig årsarkiv.');
      for (const entry of manifest.boards) {
        if (!validFile.test(entry.file) || typeof entry.title !== 'string'
          || !Array.isArray(entry.categories) || entry.categories.length !== 6) continue;
        const summary = { title: entry.title, categories: entry.categories.map(name => ({ name })) };
        let pending;
        const loadQuiz = () => {
          pending ??= read('json/annual/' + entry.file).then(readBoard).catch(error => {
            pending = null;
            throw error;
          });
          return pending;
        };
        const card = FB.Saved.makeCard(summary, true, loadQuiz);
        list.append(card);
        loadQuiz().then(quiz => {
          const collage = FB.Images.collage(quiz);
          if (collage) card.querySelector('.fb-quiz-summary').append(collage);
        }).catch(() => { /* Kortet kan framleis prøvast på nytt. */ });
      }
      if (!list.childElementCount) throw Error('Ingen årsfrøder.');
      const date = new Date(manifest.through + 'T00:00:00Z');
      const through = new Intl.DateTimeFormat('nn-NO', {dateStyle: 'medium', timeZone: 'UTC'}).format(date);
      status.textContent = 'Kvar frøde har 36 spørsmål og finale. Hendingar fram til ' + through + '.';
    } catch {
      status.textContent = 'Kunne ikkje laste årsfrødene. Prøv å laste sida på nytt.';
    }
  }

  document.addEventListener('DOMContentLoaded', show);
})(window);
