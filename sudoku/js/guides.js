/* Regeltekst og illustrerte enkeltdøme som blir brukte på skjerm og papir. */
(function (global, Sudoku) {
  'use strict';

  const { el } = global.Vy;
  const { variants, makeLayout, symbol } = Sudoku.puzzles;
  const lineRules = ['Kvart tal skal stå éin gong i kvar rad.', 'Kvart tal skal stå éin gong i kvar kolonne.'];
  const boxRule = 'Kvart tal skal stå éin gong i kvar boks.';
  const baseTopics = ['Rad', 'Kolonne', 'Boks'];
  const guides = {
    classic: { topics: baseTopics, extra: [], practice: 'Ta ei rad, ein kolonne eller ein boks som nesten er ferdig. Sjekk alltid alle tre før du set inn talet.' },
    mini: { topics: baseTopics, extra: [], practice: 'Sjå først etter ei gruppe med berre éi tom rute. Skriv moglege tal som notat om det står att fleire val.' },
    diagonal: {
      topics: ['Diagonal'], extra: ['På kvar av dei to lange diagonalane skal tala 1–9 stå éin gong.'],
      practice: 'Prøv ei tom rute på ein diagonal. Stryk tal som alt står på diagonalen, i raden, i kolonnen eller i boksen.'
    },
    jigsaw: {
      topics: ['Ujamne område'], extra: ['Dei tjukke linjene avgrensar dei ujamne områda.', 'Kvart område skal ha tala 1–9 éin gong.'],
      practice: 'Følg den tjukke kanten rundt eitt område. Vel ei tom rute og sjekk kva tal som manglar i området, raden og kolonnen.'
    },
    killer: {
      topics: ['Sum i buret'], extra: ['Tala i kvart stipla bur skal ha summen som står i hjørnet.', 'Kvart tal kan berre brukast éin gong i buret.'],
      practice: 'Start med eit lite bur. Skriv ned talkombinasjonar som gjev summen, og stryk dei som kolliderer med tal du alt ser.'
    },
    math: {
      topics: ['Pluss', 'Minus', 'Gonging', 'Deling'],
      extra: [
        'Rekn med tala i buret og teiknet +, −, × eller ÷ for å få resultatet i hjørnet.',
        'Ved minus og deling har buret to ruter. Start med det største talet.',
        'Eit bur på éi rute gjev talet direkte.'
      ],
      practice: 'Fyll først bur på éi rute. Sjekk deretter rekneteiknet i eit bur på to ruter, og bruk raden og kolonnen til å finne rekkjefølgja.'
    },
    thermo: {
      topics: ['Frå kula'], extra: ['Les termometeret frå kula. Kvart tal må vere større enn det førre.'],
      practice: 'Tel rutene på eit termometer. Tenk på kor mange større tal det må vere plass til etter kula.'
    },
    arrow: {
      topics: ['Summen langs pila'], extra: ['Summen av tala langs pila skal stå i sirkelen.'],
      practice: 'Start med ei kort pil. Prøv små tal langs pila og sjå kva sum dei kan gje i sirkelen.'
    },
    sandwich: {
      topics: ['Mellom 1 og 9'], extra: ['Talet utanfor ei rad eller ein kolonne er summen av tala mellom 1 og 9.'],
      practice: 'Sjå etter eit spor med summen 0. Der må 1 og 9 stå rett ved sida av kvarandre.'
    },
    knight: {
      topics: ['Springartrekk'], extra: ['Like tal kan heller ikkje stå eitt springartrekk frå kvarandre.', 'Eit springartrekk er to ruter éin veg og så éi rute på tvers.'],
      practice: 'Vel ei rute og sjå etter starttal eitt springartrekk unna. Stryk dei frå dei moglege tala i ruta.'
    },
    king: {
      topics: ['Kongetrekk'], extra: ['Like tal kan heller ikkje stå i ruter som møtest på skrå.'],
      practice: 'Sjekk dei fire rutene som rører hjørna til ei tom rute. Tal du ser der, kan du stryke.'
    },
    kropki: {
      topics: ['Kvit prikk', 'Svart prikk'],
      extra: ['Kvit prikk mellom to ruter tyder nabotal.', 'Svart prikk tyder at det eine talet er dobbelt så stort som det andre.', 'Bruk dei prikkane som er teikna på brettet.'],
      practice: 'Start ved ein prikk med eit tal på eine sida. Rekn ut kva som kan stå på den andre sida, og sjekk rad og kolonne.'
    },
    samurai: {
      topics: ['Felles rute'], extra: ['Bruk klassiske reglar på kvart av dei fem bretta.', 'Dei fire ytre bretta deler kvar sin hjørneboks med midtbrettet.', 'Same tal gjeld på begge bretta i ei felles rute.'],
      practice: 'Arbeid først på eit ytre brett. Når du fyller ei delt rute, kan du bruke talet vidare på midtbrettet.'
    },
    hexa: {
      topics: ['Boks med tal og bokstavar'], extra: ['Bruk tala 1–9 og bokstavane A–G.', 'Kvar boks er 4 × 4 ruter.'],
      practice: 'Tel bokstavar og tal saman. Finn eit symbol som manglar i ei nesten ferdig rad, kolonne eller boks.'
    }
  };

  function forVariant(id) {
    const { family, size } = variants[id];
    const guide = guides[family];
    const digits = 'Bruk tala frå 1 til ' + size + '.';
    if (id === 'samurai') return { ...guide, rules: guide.extra };
    if (id === 'hexa') return { ...guide, rules: [...guide.extra,
      'Kvart symbol skal stå éin gong i kvar rad.', 'Kvart symbol skal stå éin gong i kvar kolonne.',
      'Kvart symbol skal stå éin gong i kvar boks.'] };
    const extra = family === 'mini' ? [digits,
      'Kvar boks er ' + variants[id].boxHeight + ' × ' + variants[id].boxWidth + ' ruter.'] : guide.extra;
    const noBoxes = family === 'math' || id === 'jigsaw';
    return { ...guide, extra,
      rules: [digits, ...lineRules, ...(noBoxes ? [] : [boxRule]), ...extra.filter(rule => rule !== digits)] };
  }

  function rulesForPuzzle(puzzle) {
    const { rules } = forVariant(puzzle.variant);
    const { hiddenOperationRule, hiddenLongOperationRule, longSubtractionRule } = Sudoku.puzzles;
    const base = puzzle.hideOperation
      ? [...rules.slice(0, 3), puzzle.longSubtraction ? hiddenLongOperationRule : hiddenOperationRule] : rules;
    if (!puzzle.longSubtraction) return base;
    const updated = puzzle.hideOperation ? base : base.map(rule => rule === guides.math.extra[1]
      ? 'Deling gjeld bur med to ruter. Del det største talet på det minste.' : rule);
    return [...updated, longSubtractionRule];
  }

  function ruleList(items, className = 'sdk-rules') {
    const list = el('ul', className);
    list.append(...items.map(rule => el('li', '', rule)));
    return list;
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
    return { focus, target, clues: [], question: 'Kva manglar i ' + place[type] + '?',
      strategy: id === 'samurai'
        ? 'Finn talet som manglar i den markerte raden. Ruta høyrer til to brett, så talet kan brukast vidare på begge.'
        : 'Sjå kva symbol som alt er brukte i ' + place[type] + '. Finn det eine som står att.' };
  }

  const arithmetic = [
    ['+', 'Trekk tala du ser frå summen i hjørnet. Då finn du talet som manglar.', ' + '],
    ['-', 'Trekk summen av dei andre tala frå det største. Skilnaden skal vere talet i hjørnet.', ' − '],
    ['x', 'Del talet i hjørnet på tala du ser. Då finn du faktoren som manglar.', ' × '],
    ['/', 'Prøv å dele det største talet på det minste. Svaret skal vere talet i hjørnet.', ' ÷ ']
  ];

  function spotExample(id, stage, example, layout) {
    const math = variants[id].family === 'math';
    const kind = id === 'killer' || math ? 'cage' : id === 'kropki' ? 'dot' : id;
    let clue = example.clues.find(item => item.type === kind);
    if (id === 'killer') clue = example.clues.find(item => item.type === kind && item.cells.length === 2);
    if (math) clue = example.clues.find(item => item.operation === arithmetic[stage][0]);
    if (id === 'kropki') clue = example.clues.find(item => item.color === (stage ? 'black' : 'white'));
    const info = { focus: clue.cells, target: clue.cells[0], clues: [clue], question: 'Kva tal passar i den markerte ruta?' };
    const sequence = Array.from({ length: layout.size }, (_, index) => index + 1);
    if (kind === 'cage') {
      info.strategy = math ? arithmetic[stage][1] : 'Trekk talet du ser i buret frå summen i hjørnet.';
      const visible = clue.cells.slice(1).map(cell => example.solution[cell]);
      info.distractors = sequence.filter(value => Sudoku.constraints.cageTotal([value, ...visible], clue.operation) !== clue.total);
      if (math) {
        const values = clue.cells.map(cell => example.solution[cell]);
        if (stage === 1 || stage === 3) values.sort((first, second) => second - first);
        info.equation = values.join(arithmetic[stage][2]) + ' = ' + clue.total;
      }
    }
    if (kind === 'arrow') info.strategy = 'Legg saman tala langs pila. Skriv summen i sirkelen.';
    if (kind === 'thermo') {
      info.strategy = 'Start ved kula. Av tala du kan velje mellom, ser du etter eit som er mindre enn talet i neste rute.';
      info.distractors = sequence.filter(value => value >= example.solution[clue.cells[1]]);
    }
    if (kind === 'dot') {
      const pivot = example.solution[clue.cells[1]];
      info.distractors = sequence.filter(value =>
        clue.color === 'white' ? Math.abs(pivot - value) !== 1 : pivot * 2 !== value && value * 2 !== pivot);
      info.strategy = clue.color === 'white' ? 'Sjå etter eit tal som er éin større eller éin mindre enn talet ved sida av prikken.'
        : 'Dobla eller halver talet du ser. Sjekk kva som passar med svarvala.';
    }
    if (kind === 'sandwich') {
      clue = example.clues.find(item => item.total > 0);
      const ends = clue.cells.map(cell => example.solution[cell]);
      const i = Math.min(ends.indexOf(1), ends.indexOf(9));
      const j = Math.max(ends.indexOf(1), ends.indexOf(9));
      const between = clue.cells.slice(i, j + 1);
      return { ...info, target: between[1], focus: between, clues: [clue],
        strategy: 'Les summen ved kanten av brettet. Trekk frå dei synlege tala mellom 1 og 9.' };
    }
    return info;
  }

  function demonstration(id, stage = 0) {
    const example = Sudoku.guideExamples[id];
    const layout = makeLayout(id, example.regions);
    const chess = id === 'knight' || id === 'king';
    const info = chess ? {
      focus: id === 'knight' ? [2, 13] : [20, 30], target: id === 'knight' ? 13 : 30, clues: [],
      move: id === 'knight' ? [2, 4, 13] : [20, 30], question: 'Kva tal kan du stryke i den markerte ruta?',
      strategy: id === 'knight' ? 'Følg L-linja frå talet du ser. Stryk det same talet i ruta der springaren landar.'
        : 'Følg streken på skrå frå talet du ser. Stryk det same talet i ruta der kongen landar.'
    } : example.clues.length ? spotExample(id, stage, example, layout) : groupExample(id, stage, example, layout);
    const givens = Array.from(layout.active, (_, cell) => cell !== info.target && info.focus.includes(cell) ? example.solution[cell] : 0);
    const answer = example.solution[chess ? info.focus[0] : info.target];
    const length = layout.size;
    const distractors = info.distractors || [(answer % length) + 1, ((answer + 1) % length) + 1];
    const choices = [answer, ...distractors.slice(0, 2)].sort((first, second) => first - second);
    return { ...info, answer, choices, chess, puzzle: { ...example, clues: info.clues, givens } };
  }

  function picture(demo, options = {}) {
    if (demo.cappy) {
      const drawing = Sudoku.cappy.render(demo, true);
      drawing.classList.add('sdk-guide-picture');
      return drawing;
    }
    const { reveal = false, compact = false, forPrint = false, decorative = false } = options;
    const marks = demo.focus.filter(cell => demo.puzzle.givens[cell]).map(cell => symbol(demo.puzzle.givens[cell]));
    const clue = demo.clues[0];
    const parts = [];
    if (marks.length) parts.push('Markerte tal i dømet er ' + marks.join(', ') + '.');
    if (clue?.type === 'cage') parts.push('Buret er merkt ' + Sudoku.draw.cageLabel(clue, demo.puzzle.variant) + '.');
    if (clue?.type === 'sandwich') parts.push('Summen ved kanten er ' + clue.total + '.');
    parts.push(demo.question);
    if (reveal) parts.push('Svaret er ' + symbol(demo.answer) + '.');
    const values = [...demo.puzzle.givens];
    if (reveal && !demo.chess) values[demo.target] = demo.answer;
    const canCrop = !['sandwich', 'samurai'].includes(demo.puzzle.variant);
    const drawing = Sudoku.draw.render(demo.puzzle, { values, emphasis: demo.focus, target: demo.target,
      success: reveal, move: demo.move, forPrint, caption: decorative ? undefined : parts.join(' '),
      crop: compact && canCrop ? demo.focus : undefined });
    drawing.classList.add('sdk-guide-picture');
    return drawing;
  }

  Sudoku.guides = { forVariant, rulesForPuzzle, demonstration, picture, ruleList };
})(globalThis, globalThis.Sudoku);
