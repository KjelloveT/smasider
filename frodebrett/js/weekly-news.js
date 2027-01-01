/* Frødebrett — offentleg nyheitsfrøde frå den vekentlege publiseringa. */
(function (root) {
  'use strict';

  const FB = root.FB;
  const dateFormat = new Intl.DateTimeFormat('nn-NO', { dateStyle: 'medium', timeZone: 'UTC' });
  const dateId = /^\d{4}-\d{2}-\d{2}$/;
  let navigationVersion = 0;

  function label(period) {
    return dateFormat.formatRange(new Date(period.from), new Date(period.through));
  }

  // Perioden går frå laurdag til fredag. Torsdagen avgjer ISO-veka og vekeåret.
  function weekLabel(through) {
    const thursday = new Date(through);
    thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
    const year = thursday.getUTCFullYear();
    const week = 1 + Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / (7 * 86400000));
    return 'veke ' + week + ' i ' + year;
  }

  async function readJson(path) {
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) throw Error('Kunne ikkje laste nyheitsfrøda.');
    return response.json();
  }

  function readQuiz(board) {
    if (board.app !== 'frodebrett' || board.version !== 1 || board.quiz?.categories?.length !== 5) return null;
    for (const category of board.quiz.categories) {
      category.name = FB.categoryTitle(category.name);
    }
    return board.quiz;
  }

  function bindQuizActions(play, edit, booklet, load, status) {
    const statusText = status.textContent;
    const statusHidden = status.hidden;
    let ready;
    function bind(button, activate) {
      button.addEventListener('click', async () => {
        const version = ++navigationVersion;
        const hadFocus = document.activeElement === button;
        play.disabled = edit.disabled = booklet.disabled = true;
        let quiz;
        try {
          ready ??= Promise.resolve().then(load).then(quiz => {
            if (!quiz) throw Error('Kunne ikkje laste nyheitsfrøda.');
            return quiz;
          });
          quiz = await ready;
        } catch {
          ready = null;
        } finally {
          play.disabled = edit.disabled = booklet.disabled = false;
        }
        if (version !== navigationVersion || !button.getClientRects().length) return;
        if (hadFocus && document.activeElement === document.body) button.focus();
        status.hidden = quiz ? statusHidden : false;
        status.textContent = quiz ? statusText : 'Kunne ikkje laste nyheitsfrøda. Prøv att.';
        if (quiz) activate(quiz);
      });
    }
    bind(play, FB.Board.selectQuiz);
    bind(edit, FB.Editor.editCopy);
    bind(booklet, FB.Booklet.open);
  }

  async function showWeeklyQuiz() {
    const status = FB.el('weekly-news-period');
    try {
      const board = await readJson('json/weekly-news.json');
      const quiz = readQuiz(board);
      if (!quiz || !board.period) return;
      status.textContent = (board.testRun === true ? 'Prøvefrøde · Nyheiter frå ' : 'Nyheiter frå ') + label(board.period);
      FB.el('weekly-news-heading').textContent = 'Vekas nyheitsfrøde – ' + weekLabel(board.period.through);
      bindQuizActions(FB.el('btn-start-weekly-news'), FB.el('btn-copy-weekly-news'), FB.el('btn-print-weekly-news'), () => quiz, status);
      FB.show('weekly-news-actions');
      const collage = FB.Images.collage(quiz);
      if (collage) {
        collage.classList.add('fb-weekly-art');
        document.querySelector('.fb-weekly-art').replaceWith(collage);
      }
    } catch {
      status.textContent = 'Kunne ikkje laste nyheitsfrøda.';
    }
  }

  async function showArchive() {
    const archive = FB.el('weekly-news-archive');
    const list = FB.el('weekly-news-history');
    const status = FB.el('weekly-news-history-status');
    try {
      const { editions } = await readJson('json/weekly-archive/index.json');
      const periods = editions.filter(period => [period.edition, period.from, period.through].every(value => dateId.test(value)))
        .sort((a, b) => b.edition.localeCompare(a.edition));
      for (const period of periods) {
        const date = label(period);
        const actions = Vy.el('div', 'vp-actions');
        const play = Vy.el('button', 'vp-button vp-button--compact', date);
        const edit = Vy.el('button', 'vp-button vp-button--tool vp-button--compact', 'Rediger kopi');
        const booklet = Vy.el('button', 'vp-button vp-button--compact', 'Quizhefte');
        play.type = edit.type = booklet.type = 'button';
        booklet.setAttribute('aria-haspopup', 'dialog');
        booklet.setAttribute('aria-controls', 'fb-booklet-dialog');
        booklet.setAttribute('aria-label', 'Quizhefte for nyheitsfrøda frå ' + date);
        play.setAttribute('aria-haspopup', 'dialog');
        play.setAttribute('aria-controls', 'team-setup');
        edit.setAttribute('aria-label', 'Rediger kopi av nyheitsfrøda frå ' + date);
        bindQuizActions(play, edit, booklet, async () => readQuiz(await readJson('json/weekly-archive/' + period.edition + '.json')), status);
        actions.append(play, edit, booklet);
        list.append(actions);
      }
      archive.hidden = !list.childElementCount;
    } catch {
      // Den vekentlege frøda er tilgjengeleg sjølv om arkivet ikkje kan lastast.
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    showWeeklyQuiz();
    showArchive();
  });
})(window);
