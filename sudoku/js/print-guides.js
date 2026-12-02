/* Undervisningssider med opne svarruter og korte regeltillegg. */
(function (global, Sudoku) {
  'use strict';

  const { el } = global.Vy;
  const { guides, puzzles } = Sudoku;

  function example(id, stage, title, compact = false) {
    const demo = guides.demonstration(id, stage);
    const figure = el('figure', 'sdk-print-example');
    const drawing = guides.picture(demo, { compact, forPrint: true });
    const text = el('figcaption');
    text.append(el('p', '', demo.strategy));
    if (id === 'thermo' || id === 'kropki') {
      text.append(el('p', '', 'Vel mellom ' + demo.choices.map(puzzles.symbol).join(', ') + '.'));
    }
    if (demo.equation) text.append(el('p', 'sdk-print-equation', demo.equation));
    figure.append(el('h4', '', title), drawing, text);
    return figure;
  }

  function basics() {
    const content = el('section', 'sdk-print-basics');
    const { rules, topics } = guides.forVariant('classic');
    const examples = el('div', 'sdk-print-basics-examples');
    examples.append(...topics.map((topic, stage) => example('classic', stage, topic)));
    const approach = el('ol', 'sdk-print-strategies');
    approach.append(
      el('li', '', 'Start med ei rad, ein kolonne eller ein boks som nesten er full.'),
      el('li', '', 'Finn kva tal som manglar. Sjekk både raden, kolonnen og boksen før du fyller ruta.'),
      el('li', '', 'Skriv små notat i ruta når fleire tal framleis kan passe. Stryk tal frå notata etter kvart som du fyller brettet.')
    );
    content.append(guides.ruleList(rules, 'sdk-print-rules'), el('h3', '', 'Finn talet som manglar i kvar figur'),
      examples, el('h3', '', 'Slik kjem du vidare på eit heilt brett'), approach,
      el('p', '', 'Om 2 og 6 manglar i raden og kolonnen har 2 frå før, står 6 att for ruta.'));
    return content;
  }

  function math(ids) {
    const id = ids[0];
    const { topics, rules } = guides.forVariant(id);
    const content = el('section', 'sdk-print-math');
    const examples = el('div', 'sdk-print-math-examples');
    examples.append(...topics.map((topic, stage) => example(id, stage, topic, true)));
    const items = ids.length > 1 ? [
      'På 4 × 4-brettet brukar du 1–4. På 6 × 6-brettet brukar du 1–6.', ...rules.slice(1)
    ] : rules;
    content.append(guides.ruleList(items, 'sdk-print-rules'), el('h3', '', 'Dei fire rekneteikna'), examples);
    return content;
  }

  function variant(ids) {
    const id = ids[0];
    const { name, family } = puzzles.variants[id];
    const options = guides.forVariant(id);
    const figures = el('div', 'sdk-print-extra-figures');
    const examples = id === 'kropki' ? [0, 1] : [id === 'mini6' ? 2 : 0];
    figures.append(...examples.map(stage => example(id, stage, options.topics[stage], id !== 'samurai')));
    const title = ids.length > 1 ? name : puzzles.label({ variant: id });
    const items = family === 'mini' && ids.length > 1 ? [
      'På 4 × 4 brukar du 1–4 og boksar på 2 × 2 ruter.',
      'På 6 × 6 brukar du 1–6 og boksar med to rader og tre kolonnar.'
    ] : options.extra;
    const content = el('section', 'sdk-sheet-rule');
    content.append(el('h3', '', 'Slik fungerer ' + title), guides.ruleList(items, 'sdk-print-rules'), figures);
    return content;
  }

  Sudoku.printGuides = { basics, math, variant };
})(globalThis, globalThis.Sudoku);
