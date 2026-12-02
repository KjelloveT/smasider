/* Regeltekst og små illustrerte øvingar. Same døme i opplæring og hefte. */
(function (global, Sudoku) {
  'use strict';

  const { el } = global.Vy;
  const { variants, label, makeLayout, symbol } = Sudoku.puzzles;
  const classic = 'Kvart tal skal stå éin gong i kvar rad, kolonne og boks.';
  const guides = {
    classic: { rule: classic, topics: ['Rad', 'Kolonne', 'Boks'] },
    mini: { rule: classic, topics: ['Rad', 'Kolonne', 'Boks'] },
    diagonal: { rule: classic + ' Dei to diagonalane frå hjørne til hjørne skal òg ha alle tala éin gong.', topics: ['Diagonal'] },
    jigsaw: { rule: 'Kvart tal skal stå éin gong i kvar rad, kolonne og kvart område med tjukk kant. Kvart slikt område har ni ruter.', topics: ['Område'] },
    killer: { rule: classic + ' Tala i kvart stipla bur må ha summen i hjørnet. Kvart tal kan berre brukast éin gong i buret.', topics: ['Sum i buret'] },
    math: {
      rule: 'Kvart tal skal stå éin gong i kvar rad og kolonne. Rekn med tala i buret og teiknet +, −, × eller ÷ for å få resultatet i hjørnet. Ved minus og deling brukar du det største talet fyrst. Slike bur har to ruter. Eit bur på éi rute gjev talet direkte.',
      topics: ['Pluss', 'Minus', 'Gonging', 'Deling']
    },
    thermo: { rule: classic + ' Les termometeret frå kula. Kvart tal må vere større enn det førre.', topics: ['Frå kula'] },
    arrow: { rule: classic + ' Legg saman tala på streken langs pila. Summen skal stå i sirkelen.', topics: ['Summen av pila'] },
    sandwich: { rule: classic + ' Talet utanfor ei rad eller ein kolonne er summen av tala mellom 1 og 9.', topics: ['Mellom 1 og 9'] },
    knight: { rule: classic + ' To like tal kan heller ikkje stå eitt springartrekk frå kvarandre. Det er to ruter éin veg og så éi rute på tvers.', topics: ['Springartrekk'] },
    king: { rule: classic + ' To like tal kan heller ikkje stå i ruter som møtest på skrå, slik ein konge kan gå i sjakk.', topics: ['Kongetrekk'] },
    kropki: { rule: classic + ' Kvit prikk mellom to ruter tyder nabotal. Svart prikk tyder at det eine talet er dobbelt så stort som det andre. Les dei prikkane som er teikna.', topics: ['Kvit prikk', 'Svart prikk'] },
    samurai: { rule: 'Klassiske reglar gjeld på kvart av dei fem bretta. Dei fire ytre bretta deler kvar sin hjørneboks med midtbrettet. Ei felles rute har same tal på begge bretta.', topics: ['Felles rute'] },
    hexa: { rule: 'Bruk 1–9 og A–G éin gong i kvar rad, kolonne og boks på 4 × 4 ruter.', topics: ['Boks med tal og bokstavar'] }
  };

  function forVariant(id) {
    const variant = variants[id];
    const guide = guides[variant.family];
    if (id === 'hexa' || id === 'samurai') return guide;
    return { ...guide, rule: 'Bruk tala frå 1 til ' + variant.size + '. ' + guide.rule };
  }

  function groupExample(id, stage, example, layout) {
    const types = ['row', 'column', 'box'];
    const type = { diagonal: 'diagonal', jigsaw: 'region', samurai: 'row', hexa: 'box' }[id] || types[stage];
    const group = layout.groups.find(item => item.type === type && (id !== 'samurai' || item.cells.includes(132))
      && (id !== 'hexa' || item.cells.some(cell => example.solution[cell] > 9)));
    const focus = group.cells;
    const target = id === 'samurai' ? 132 : id === 'hexa' ? focus.find(cell => example.solution[cell] > 9)
      : focus[Math.floor(focus.length / 2)];
    const place = { row: 'raden', column: 'kolonnen', box: 'boksen', diagonal: 'diagonalen', region: 'området' };
    return { focus, target, clues: [],
      question: 'Kva manglar i ' + place[type] + '?',
      explanation: id === 'samurai' ? 'Talet som manglar i raden, gjeld òg i den delte ruta på brettet ved sida av.'
        : 'Sjå kva som er brukt i ' + place[type] + '. Det siste ledige symbolet høyrer til i ruta med svart ramme.' };
  }

  function spotExample(id, stage, example, layout) {
    const kind = id === 'killer' || variants[id].family === 'math' ? 'cage' : id === 'kropki' ? 'dot' : id;
    let clue = example.clues.find(item => item.type === kind);
    if (id === 'killer') clue = example.clues.find(item => item.type === kind && item.cells.length === 2);
    if (variants[id].family === 'math') clue = example.clues.find(item => item.operation === ['+', '-', 'x', '/'][stage]);
    if (id === 'kropki') clue = example.clues.find(item => item.color === (stage ? 'black' : 'white'));
    const info = { focus: clue.cells, target: clue.cells[0], clues: [clue], question: 'Kva tal passar i den markerte ruta?' };
    if (kind === 'cage') {
      info.explanation = 'Bruk talet i hjørnet og tala du ser i buret for å finne talet som manglar.';
      info.distractors = Array.from({ length: layout.size }, (_, index) => index + 1).filter(value => {
        const values = [value, ...clue.cells.slice(1).map(cell => example.solution[cell])];
        return Sudoku.constraints.cageTotal(values, clue.operation) !== clue.total;
      });
    }
    if (kind === 'arrow') info.explanation = 'Legg saman tala langs pila. Summen skal inn i ruta med sirkelen.';
    if (kind === 'thermo') {
      info.explanation = 'Start ved kula. Talet der må vere lågare enn talet i neste rute.';
      const next = example.solution[clue.cells[1]];
      info.distractors = Array.from({ length: layout.size - next + 1 }, (_, i) => next + i);
    }
    if (kind === 'dot') {
      const pivot = example.solution[clue.cells[1]];
      info.distractors = Array.from({ length: layout.size }, (_, index) => index + 1).filter(value =>
        clue.color === 'white' ? Math.abs(pivot - value) !== 1 : pivot * 2 !== value && value * 2 !== pivot);
      info.explanation = clue.color === 'white' ? 'Finn talet som ligg éin unna talet på andre sida av prikken.'
        : 'Finn paret der det eine talet er dobbelt så stort som det andre.';
    }
    if (kind === 'sandwich') {
      clue = example.clues.find(item => item.total > 0);
      const ends = clue.cells.map(cell => example.solution[cell]);
      const i = Math.min(ends.indexOf(1), ends.indexOf(9));
      const j = Math.max(ends.indexOf(1), ends.indexOf(9));
      const between = clue.cells.slice(i, j + 1);
      return { ...info, target: between[1], focus: between, clues: [clue],
        explanation: 'Trekk dei synlege tala mellom 1 og 9 frå den oppgjevne summen.' };
    }
    return info;
  }

  function demonstration(id, stage = 0) {
    const example = Sudoku.guideExamples[id];
    const layout = makeLayout(id, example.regions);
    const chess = id === 'knight' || id === 'king';
    const info = chess ? {
      focus: id === 'knight' ? [2, 13] : [20, 30], target: id === 'knight' ? 13 : 30, clues: [],
      question: 'Kva tal kan du stryke i den markerte ruta?',
      explanation: id === 'knight' ? 'Den markerte ruta ligg eitt springartrekk unna talet du ser.'
        : 'Talruter som møtest på skrå, kan ikkje ha same tal.'
    } : example.clues.length ? spotExample(id, stage, example, layout) : groupExample(id, stage, example, layout);
    const values = layout.active.map((_, cell) => cell !== info.target && info.focus.includes(cell) ? example.solution[cell] : 0);
    const answer = example.solution[chess ? info.focus[0] : info.target];
    const length = layout.size;
    const distractors = info.distractors || [(answer % length) + 1, ((answer + 1) % length) + 1];
    const choices = [answer, ...distractors.slice(0, 2)].sort((first, second) => first - second);
    return { ...info, answer, choices, chess, puzzle: { ...example, clues: info.clues, givens: Array.from(values) } };
  }

  function picture(demo, reveal) {
    const canvas = el('canvas', 'sdk-guide-picture');
    canvas.setAttribute('role', 'img');
    const marks = demo.focus.filter(cell => demo.puzzle.givens[cell]).map(cell =>
      symbol(demo.puzzle.givens[cell]));
    canvas.setAttribute('aria-label', (marks.length ? 'Markerte tal i dømet er ' + marks.join(', ') + '. ' : '')
      + demo.question + (reveal ? ' Svaret er ' + symbol(demo.answer) + '.' : ''));
    const values = [...demo.puzzle.givens];
    if (reveal && !demo.chess) values[demo.target] = demo.answer;
    Sudoku.draw.paint(canvas, demo.puzzle, { values, unit: 45, emphasis: demo.focus, target: demo.target });
    return canvas;
  }

  function printCard(id) {
    const { rule, topics } = forVariant(id);
    const demo = demonstration(id);
    const card = el('section', 'sdk-sheet-rule');
    const title = el('h3', '', 'Slik løyser du ' + label(demo.puzzle));
    const text = el('div', 'sdk-sheet-rule-text');
    text.append(el('p', '', rule), el('h4', '', topics[0]),
      el('p', '', demo.question + ' Vel mellom ' + demo.choices.map(symbol).join(', ') + '.'),
      el('p', '', demo.explanation), el('p', '', 'Svaret i dømet er ' + symbol(demo.answer) + '.'));
    card.append(title, text, picture(demo, true));
    return card;
  }

  function connect(root, startPractice) {
    const select = root.querySelector('select');
    const stages = root.querySelector('.sdk-guide-stages');
    const text = root.querySelector('.sdk-guide-text');
    const diagram = root.querySelector('.sdk-guide-diagram');
    let stage = 0;
    select.replaceChildren(...Object.keys(variants).map(id => Sudoku.settings.option(id, label({ variant: id }))));
    select.value = 'mini4';

    function render(moveFocus = false) {
      const id = select.value;
      const guide = forVariant(id);
      const demo = demonstration(id, stage);
      const tabs = guide.topics.map((topic, index) => {
        const action = el('button', 'vp-button vp-button--compact', topic);
        action.type = 'button';
        action.setAttribute('aria-pressed', stage === index);
        action.addEventListener('click', () => { stage = index; render(true); });
        return action;
      });
      stages.hidden = tabs.length < 2;
      stages.replaceChildren(...tabs);
      const result = el('p', 'sdk-guide-result');
      result.setAttribute('role', 'status');
      const answers = el('div', 'sdk-actions');
      for (const value of demo.choices) {
        const action = el('button', 'vp-button vp-button--compact', symbol(value));
        action.type = 'button';
        action.addEventListener('click', () => {
          const right = value === demo.answer;
          result.textContent = right ? 'Rett! ' + demo.explanation : 'Prøv ein gong til. ' + demo.explanation;
          if (right && !demo.chess) diagram.replaceChildren(picture(demo, true));
        });
        answers.append(action);
      }
      const question = el('h3', 'vp-heading', demo.question);
      text.replaceChildren(el('p', '', guide.rule), question, answers, result);
      diagram.replaceChildren(picture(demo, false));
      if (moveFocus) tabs[stage].focus();
    }

    select.addEventListener('change', () => { stage = 0; render(); });
    root.querySelector('[data-guide-practice]').addEventListener('click', () => startPractice(select.value));
    render();
  }

  Sudoku.guides = { forVariant, demonstration, printCard, connect };
})(globalThis, globalThis.Sudoku);
