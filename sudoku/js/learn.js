/* Ei fast løype frå små brett til variantane, med eitt spelebart brett per kapittel. */
(function (global, Sudoku) {
  'use strict';

  const { el } = global.Vy;
  const { label, symbol } = Sudoku.puzzles;

  function steps() {
    return Sudoku.variantCards.order.flatMap(variant => {
      const { topics } = Sudoku.guides.forVariant(variant);
      const examples = variant === 'mini6' ? [2] : topics.map((_, index) => index);
      return [...examples.map(stage => ({ variant, stage, title: topics[stage] })),
        { variant, practice: true, title: 'Øvingsbrett' }];
    });
  }

  function connect(root, { practice, example, finish }) {
    const at = selector => root.querySelector(selector);
    const next = at('[data-learn-next]');
    const back = at('[data-learn-back]');
    const title = at('#sdk-learn-title');
    const progress = at('.sdk-learn-progress');
    const controls = at('.sdk-guide-answers');
    const feedback = at('.sdk-guide-result');
    const exercise = at('.sdk-guide-quiz');
    const picture = at('.sdk-guide-diagram');
    const question = at('.sdk-guide-question');
    const strategy = at('.sdk-guide-strategy p');
    const itinerary = steps();
    const solved = new Set();
    const saved = new Map();
    let index = 0;

    function show(focus = false) {
      const number = index;
      const { variant, stage, practice: playable, title: topic } = itinerary[number];
      const guide = Sudoku.guides.forVariant(variant);
      title.textContent = label({ variant }) + ' · ' + topic;
      progress.textContent = 'Steg ' + (number + 1) + ' av ' + itinerary.length;
      root.dataset.lessonType = playable ? 'practice' : 'example';
      exercise.hidden = playable;
      picture.hidden = playable;
      strategy.textContent = playable ? guide.practice : '';
      back.disabled = number === 0;
      next.textContent = number === itinerary.length - 1 ? 'Til variantane' : 'Neste';
      if (playable) {
        const board = Sudoku.guideExamples[variant];
        practice(board, saved.get(variant), state => saved.set(variant, state));
      } else {
        example();
        const demo = Sudoku.guides.demonstration(variant, stage);
        strategy.textContent = demo.strategy;
        question.textContent = demo.question;
        const chosen = solved.has(number);
        picture.replaceChildren(Sudoku.guides.picture(demo, { reveal: chosen }));
        const message = demo.chess ? 'Flott! Du fann talet som skal strykast.' : 'Flott! Du fann rett tal.';
        feedback.replaceChildren(...(chosen ? [Sudoku.celebration.make(message, false)] : []));
        const actions = demo.choices.map(value => {
          const button = el('button', 'vp-button vp-button--tool', symbol(value));
          button.type = 'button';
          button.disabled = chosen && value !== demo.answer;
          button.setAttribute('aria-pressed', chosen && value === demo.answer);
          button.addEventListener('click', () => {
            if (solved.has(number)) return;
            if (value !== demo.answer) {
              feedback.replaceChildren(el('p', 'vp-notice vp-notice--text vp-notice--warning', 'Prøv ein gong til. Sjå på strategien.'));
              return;
            }
            solved.add(number);
            button.setAttribute('aria-pressed', 'true');
            for (const answer of actions) if (answer !== button) answer.disabled = true;
            picture.replaceChildren(Sudoku.guides.picture(demo, { reveal: true }));
            feedback.replaceChildren(Sudoku.celebration.make(message));
          });
          return button;
        });
        controls.replaceChildren(...actions);
      }
      if (focus) title.focus({ preventScroll: true });
    }

    back.addEventListener('click', () => {
      if (index > 0) {
        index--;
        show(true);
      }
    });
    next.addEventListener('click', () => {
      if (index === itinerary.length - 1) finish();
      else {
        index++;
        show(true);
      }
    });

    return {
      open(variant, focus = false) {
        if (variant) {
          const chapter = itinerary.findIndex(step => step.variant === variant);
          if (chapter !== -1) index = chapter;
        }
        show(focus);
      }
    };
  }

  Sudoku.learn = { connect, steps };
})(globalThis, globalThis.Sudoku);
