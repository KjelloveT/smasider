/* Undervisningssider med opne svarruter og korte regeltillegg. */
(function (global, Sudoku) {
  'use strict';

  const { el, slug } = global.Vy;
  const { guides, puzzles } = Sudoku;

  function example(id, stage, title, compact = false) {
    const demo = guides.demonstration(id, stage);
    const explanation = [demo.strategy];
    if (id === 'thermo' || id === 'kropki') {
      explanation.push('Vel mellom ' + demo.choices.map(puzzles.symbol).join(', ') + '.');
    }
    return { title, demo, compact, explanation };
  }

  function figureFor({ title, demo, compact, explanation }) {
    const figure = el('figure', 'sdk-print-example');
    const drawing = guides.picture(demo, { compact, forPrint: true });
    const text = el('figcaption');
    text.append(...explanation.map(line => el('p', '', line)));
    if (demo.equation) text.append(el('p', 'sdk-print-equation', demo.equation));
    figure.append(el('h4', '', title), drawing, text);
    return figure;
  }

  function basics() {
    const { rules, topics } = guides.forVariant('classic');
    return {
      kind: 'basics', basename: 'grunnreglar', title: 'Slik løyser du sudoku', rules,
      exampleTitle: 'Finn talet som manglar i kvar figur',
      examples: topics.map((topic, stage) => example('classic', stage, topic)),
      strategyTitle: 'Slik kjem du vidare på eit heilt brett',
      strategy: [
        'Start med ei rad, ein kolonne eller ein boks som nesten er full.',
        'Finn kva tal som manglar. Sjekk både raden, kolonnen og boksen før du fyller ruta.',
        'Skriv små notat i ruta når fleire tal framleis kan passe. Stryk tal frå notata etter kvart som du fyller brettet.'
      ],
      note: 'Om 2 og 6 manglar i raden og kolonnen har 2 frå før, står 6 att for ruta.'
    };
  }

  function math(ids, { hidden = false, shown = true, longSubtraction = false } = {}) {
    const id = ids[0];
    const { topics } = guides.forVariant(id);
    const rules = guides.rulesForPuzzle({ variant: id, longSubtraction });
    const sizes = ids.map(variant => puzzles.variants[variant].size).sort((a, b) => a - b);
    const ranges = sizes.map(size => 'På ' + size + ' × ' + size + '-brettet brukar du 1–' + size + '.');
    const items = sizes.length > 1 ? [ranges.join(' '), ...rules.slice(1)] : rules;
    return {
      kind: 'math', basename: 'mathdoku', title: 'Slik løyser du ' + (ids.length > 1 ? 'Mathdoku' : puzzles.label({ variant: id })),
      rules: hidden
        ? [...new Set([...(shown ? items : items.slice(0, 3)),
          ...guides.rulesForPuzzle({ variant: id, hideOperation: true, longSubtraction }).slice(3)])] : items,
      exampleTitle: 'Dei fire rekneteikna',
      examples: topics.map((topic, stage) => example(id, stage, topic, true))
    };
  }

  function variant(ids) {
    const id = ids[0];
    const { name, family } = puzzles.variants[id];
    const options = guides.forVariant(id);
    const examples = id === 'kropki' ? [0, 1] : [id === 'mini6' ? 2 : 0];
    const title = ids.length > 1 ? name : puzzles.label({ variant: id });
    const items = family === 'mini' && ids.length > 1 ? [
      'På 4 × 4 brukar du 1–4 og boksar på 2 × 2 ruter.',
      'På 6 × 6 brukar du 1–6 og boksar med to rader og tre kolonnar.'
    ] : options.extra;
    return {
      kind: 'variant', basename: slug(name), title: 'Slik fungerer ' + title, rules: items,
      examples: examples.map(stage => example(id, stage, options.topics[stage], id !== 'samurai'))
    };
  }

  function render(card) {
    const variant = card.kind === 'variant';
    const content = el('section', variant ? 'sdk-sheet-rule' : 'sdk-print-' + card.kind);
    const figures = el('div', variant ? 'sdk-print-extra-figures' : 'sdk-print-' + card.kind + '-examples');
    figures.append(...card.examples.map(figureFor));
    if (variant) content.append(el('h3', '', card.title));
    content.append(guides.ruleList(card.rules, 'sdk-print-rules'));
    if (card.exampleTitle) content.append(el('h3', '', card.exampleTitle));
    content.append(figures);
    if (card.strategy) {
      const approach = el('ol', 'sdk-print-strategies');
      approach.append(...card.strategy.map(item => el('li', '', item)));
      content.append(el('h3', '', card.strategyTitle), approach, el('p', '', card.note));
    }
    return content;
  }

  Sudoku.printGuides = { basics, math, variant, render };
})(globalThis, globalThis.Sudoku);
