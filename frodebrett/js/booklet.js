/* Frødebrett — lokalt utskriftshefte for eitt brett. */
(function (root) {
  'use strict';

  const FB = root.FB;
  const el = (tag, className, text) => Vy.el(tag, className || '', text);
  const clean = value => typeof value === 'string' ? value.trim() : '';

  function collect(quiz) {
    const groups = [];
    let number = 0;
    function add(question, final = false) {
      const answer = clean(question?.answer);
      const image = FB.Images.valid(question?.image) ? question.image : '';
      const prompt = clean(question?.question);
      if (!answer || (!prompt && !image)) return null;
      const { options, hint } = FB.Hints.parts(question, final);
      return {
        number: ++number, prompt, answer, image,
        alt: clean(question.imageAlt) || 'Bilete til spørsmålet',
        credit: question.imageCredit,
        options: options || [],
        hint, preClue: final ? clean(question.hint) : ''
      };
    }
    for (const category of quiz?.categories || []) {
      const questions = FB.POINTS.map(points => add(category.questions.find(q => q?.points === points))).filter(Boolean);
      if (questions.length) groups.push({ title: FB.categoryTitle(clean(category.name)) || 'Spørsmål', questions });
    }
    const final = add(quiz?.final, true);
    if (final) {
      const category = clean(quiz.final.category);
      groups.push({ title: category ? 'Finale: ' + category : 'Finale', questions: [final] });
    }
    return { title: clean(quiz?.title) || 'Frødebrett', groups };
  }

  function imageFor(question, pending) {
    const figure = el('figure', 'fb-booklet-figure');
    const image = el('img');
    image.alt = question.alt;
    const fallback = el('p', 'fb-booklet-image-missing', 'Biletet kunne ikkje lastast.');
    fallback.hidden = true;
    pending.push(new Promise(resolve => {
      image.addEventListener('load', () => resolve(true), { once: true });
      image.addEventListener('error', () => {
        image.hidden = true;
        fallback.hidden = false;
        resolve(false);
      }, { once: true });
    }));
    image.src = question.image;
    figure.append(image, fallback);
    const caption = FB.BookletText.caption(question);
    if (caption) figure.append(el('figcaption', '', caption));
    return figure;
  }

  function questionRow(question, withChoices, pending, images, compact) {
    const row = el('li', 'fb-booklet-question');
    row.value = question.number;
    const layout = el('div', 'fb-booklet-question-layout');
    const content = el('div', 'fb-booklet-question-content');
    const prompt = el('p', 'fb-booklet-prompt');
    prompt.append(el('strong', '', question.number + '. '), question.prompt || (images ? 'Sjå på biletet.' : '[Bilete: ' + question.alt + ']'));
    layout.append(prompt);
    if (withChoices && question.options.length) {
      const choices = el('ol', 'fb-booklet-options');
      question.options.forEach((option, i) => {
        const item = el('li');
        const box = el('span', 'fb-booklet-tick');
        box.setAttribute('aria-hidden', 'true');
        item.append(box, el('span', '', 'ABCD'[i] + '. ' + option));
        choices.append(item);
      });
      content.append(choices);
    } else if (!compact) {
      const box = el('div', 'fb-booklet-answer-box', 'Svar:');
      content.append(box);
    }
    layout.append(content);
    if (question.image && images) {
      layout.classList.add('fb-booklet-with-image');
      layout.append(imageFor(question, pending));
    }
    row.append(layout);
    return row;
  }

  let booklet;

  function settings() {
    return {
      images: FB.el('fb-booklet-images').checked,
      choices: FB.el('fb-booklet-choice').checked,
      includeKey: FB.el('fb-booklet-key').checked,
      hints: FB.el('fb-booklet-hints').checked
    };
  }

  function render() {
    const { choices: withChoices, hints: withHints, includeKey, images } = settings();
    const layout = FB.el('fb-booklet-layout').value;
    const compact = layout === 'compact';
    FB.el('fb-booklet-hints').disabled = !includeKey || !booklet.groups.some(group => group.questions.some(q => q.hint || q.preClue));
    const body = FB.el('fb-booklet-pages');
    body.dataset.layout = layout;
    const status = FB.el('fb-booklet-status');
    const print = FB.el('fb-booklet-print');
    const pending = [];
    const worksheet = el('div', 'fb-booklet-student');
    const intro = el('header', 'fb-booklet-intro');
    intro.append(
      el('h1', '', booklet.title),
      el('p', 'fb-booklet-name', 'Namn: ____________________________________'),
      el('p', 'fb-booklet-instructions', compact ? (withChoices ? 'Kryss av eller skriv svaret på eit eige ark.' : 'Skriv svara på eit eige ark.') : withChoices
        ? 'Set kryss ved eitt rett svar. Skriv svaret i ruta der du ikkje får alternativ.'
        : 'Skriv svaret i ruta under kvart spørsmål.')
    );
    const answerKey = el('section', 'fb-booklet-key fb-booklet-sheet');
    answerKey.append(el('h2', '', 'Fasit'), el('p', 'fb-booklet-teacher', 'Til læraren · ' + booklet.title));
    const answers = el('ol', 'fb-booklet-answers');

    const footer = () => FB.el('fb-booklet-footer').content.cloneNode(true);
    for (const [index, group] of booklet.groups.entries()) {
      const section = el('section', 'fb-booklet-category fb-booklet-sheet');
      if (index === 0) section.append(intro);
      section.append(el('h2', '', group.title));
      const list = el('ol', 'fb-booklet-questions');
      list.start = group.questions[0].number;
      for (const question of group.questions) {
        list.append(questionRow(question, withChoices, pending, images, compact));
        if (!includeKey) continue;
        const answer = el('li', '', FB.BookletText.answerText(question, withChoices));
        if (withHints && question.preClue) answer.append(el('p', 'fb-booklet-key-hint', 'Hint før innsats: ' + question.preClue));
        if (withHints && question.hint) answer.append(el('p', 'fb-booklet-key-hint', 'Hint: ' + question.hint));
        answers.append(answer);
      }
      section.append(list);
      if (!compact || index === booklet.groups.length - 1) section.append(footer());
      worksheet.append(section);
    }
    answerKey.append(answers, footer());
    body.replaceChildren(worksheet);
    if (includeKey) body.append(answerKey);
    body.scrollTop = 0;
    const brand = body.querySelector('.fb-booklet-brand img');
    pending.push(brand.decode().then(() => true, () => false));
    print.disabled = pending.length > 0;
    status.textContent = pending.length ? 'Lastar bileta…' : '';
    Promise.all(pending).then(results => {
      if (worksheet.parentNode !== body) return;
      print.disabled = false;
      status.textContent = results.includes(false) ? 'Nokre bilete kunne ikkje lastast. Sjå over heftet før utskrift.' : '';
    });
  }

  function open(quiz) {
    booklet = collect(quiz);
    if (!booklet.groups.length) {
      Vy.toast('Frøda har ingen ferdige spørsmål å skrive ut.');
      return;
    }
    FB.el('fb-booklet-written').checked = true;
    FB.el('fb-booklet-hints').checked = false;
    FB.el('fb-booklet-key').checked = true;
    FB.el('fb-booklet-images').checked = true;
    FB.el('fb-booklet-layout').value = 'double';
    render();
    FB.openOverlay('fb-booklet-dialog');
  }

  function bind() {
    const dialog = FB.el('fb-booklet-dialog');
    Vy.bindOverlayClose(dialog);
    FB.el('fb-booklet-close').addEventListener('click', () => FB.closeOverlay(dialog.id));
    dialog.querySelector('.fb-booklet-controls').addEventListener('change', render);
    const textData = () => FB.BookletText.paragraphs(booklet, settings());
    const status = FB.el('fb-booklet-status');
    const word = FB.el('fb-booklet-word');
    word.addEventListener('click', async () => {
      word.disabled = true;
      status.textContent = 'Lagar Word-fila…';
      try {
        const missing = await FB.BookletText.download(textData(), booklet.title);
        status.textContent = missing ? 'Nokre bilete manglar i Word-fila. Sjå over spørsmåla.' : '';
      } catch {
        status.textContent = 'Kunne ikkje lage Word-fila. Prøv å kopiere teksten.';
      } finally {
        word.disabled = false;
      }
    });
    FB.el('fb-booklet-copy').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(FB.BookletText.plain(textData()));
        status.textContent = 'Teksten er kopiert.';
      } catch {
        status.textContent = 'Nettlesaren tillét ikkje kopiering. Prøv Word-fila.';
      }
    });
    FB.el('fb-booklet-print').addEventListener('click', () => root.print());
  }

  FB.Booklet = { open, bind, collect };
})(window);
