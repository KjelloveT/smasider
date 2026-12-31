// Adapter for the workbook. Keep non-numeric boards out of the Sudoku engine.
(function (Sudoku) {
  'use strict';
  const names = { classic: 'Klassisk', duo: 'Duo', trio: 'Trio', small: 'Småområde', compass: 'Kompass' };
  const variants = Object.fromEntries(Object.entries(names).map(([id, name]) => {
    const family = 'cappy-' + id;
    return [family, { family, name: 'Cappydoku · ' + name, id,
      levels: id === 'classic' ? ['Lett', 'Middels', 'Vanskeleg', 'Ekstrem'] : ['Lettare', 'Vanskeleg', 'Ekstrem'] }];
  }));

  function config(variant, level) {
    const { id } = variants[variant];
    return id === 'classic' ? { id: String(5 + Number(level)), level: 0 } : { id, level: Number(level) };
  }

  function parse(code) {
    const match = /^([5678]|duo|trio|small|compass)-(?:v1-([012])-([1-9a-z][0-9a-z]{0,6})|([1-9]\d{0,2}))$/.exec(code);
    if (!match) return null;
    const [, id, band, token, index] = match;
    const classic = !!Number(id);
    const seed = parseInt(token, 36);
    if (index ? +index > (classic ? 100 : 75) : seed > 2147483647 || (classic && band !== '0')) return null;
    return { variant: 'cappy-' + (classic ? 'classic' : id),
      level: classic ? +id - 5 : index ? Math.floor((index - 1) / 25) : +band,
      ...(index ? { fixed: +index } : { replay: true, seed }) };
  }

  function describe(puzzle) {
    const info = variants[puzzle.variant];
    const n = Math.sqrt(puzzle.board.map.length);
    return info.name + ' · ' + n + '×' + n + ' · ' + info.levels[puzzle.level];
  }

  const link = code => new URL('cappydoku.html#' + code, location.href).href;
  const address = code => 'www.vyrdepil.no/sudoku/cappydoku#' + code;

  function render({ board: { map, clues = {} }, solution, code }, solved, image = false) {
    const node = Sudoku.draw.element;
    const n = Math.sqrt(map.length), w = n * 100 + 10, h = image ? w * 1.1 : w;
    const svg = node('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'sdk-rendered-board',
      role: 'img', 'aria-label': (solved ? 'Fasit ' : 'Brett ') + code,
      'font-family': 'sans-serif', fill: 'black' });
    svg.append(node('rect', { width: w, height: h, fill: 'white' }));
    let grid = '', edges = '';
    const dots = new Set(solved ? solution : []);
    Array.from(map).forEach((a, i) => {
      const x = 5 + i % n * 100, y = 5 + Math.floor(i / n) * 100;
      if (i % n && a !== map[i - 1]) edges += 'M' + x + ' ' + y + 'v100';
      if (i >= n && a !== map[i - n]) edges += 'M' + x + ' ' + y + 'h100';
      svg.append(node('text', { x: x + 9, y: y + 26, 'font-size': 23 }, /\d/.test(a) ? String.fromCharCode(65 + +a) : a));
      if (dots.has(i)) svg.append(node('circle', { cx: x + 50, cy: y + 50, r: 25, 'data-animal': i }));
      // Foreground strokes survive disabled backgrounds and missing arrow fonts.
      for (const d of clues[i] || '') {
        svg.append(node('path', { transform: 'translate(' + (x + 50) + ' ' + (y + 50) + ') rotate(' + d * 90 + ')',
          d: 'M0 0V-36 M-12 -23L0 -36L12 -23', fill: 'none', stroke: 'black',
          'stroke-width': 6, 'stroke-linejoin': 'round', 'data-arrow': i + '-' + d }));
      }
    });
    for (let i = 105; i < w - 5; i += 100) grid += 'M5 ' + i + 'h' + n * 100 + 'M' + i + ' 5v' + n * 100;
    svg.append(node('path', { d: grid, stroke: '#888', 'stroke-width': 1.6 }),
      node('path', { d: edges, stroke: 'black', 'stroke-width': 6, 'stroke-linecap': 'square' }),
      node('rect', { x: 5, y: 5, width: w - 10, height: w - 10, fill: 'none', stroke: 'black', 'stroke-width': 8 }));
    if (image) {
      svg.setAttribute('width', 1600);
      svg.setAttribute('height', 1760);
      const title = describe({ ...parse(code), board: { map } });
      svg.append(node('text', { x: w / 2, y: w * 1.039, 'text-anchor': 'middle', 'font-size': w * .031 },
        (solved ? 'Fasit · ' : '') + title),
        node('text', { x: w / 2, y: w * 1.08, 'text-anchor': 'middle', 'font-size': w * .026 }, address(code)));
    }
    return svg;
  }

  function guide(family) {
    const { id, name } = variants[family];
    const count = id === 'classic' ? 1 : id === 'trio' ? 3 : 2;
    const rules = ['Set ' + count + ' i kvar rad og kolonne og ' + (id === 'small' ? 1 : count) +
      ' i kvart område. Teikn ein prikk for kvar kapybara.',
      'Tjukke strekar skil områda. Ruter med same bokstav høyrer saman.',
      'To dyr kan aldri stå i naboruter, heller ikkje på skrå.'];
    const compass = id === 'compass';
    if (compass) rules.push('Pilrutene er tomme. Pilene viser alle retningar til dei næraste dyra i rada og kolonnen. Ved lik avstand får du fleire piler.');
    return { kind: 'variant', title: name, basename: family, rules, examples: [{
      title: compass ? 'To like nære dyr' : 'Avstand i eit utsnitt', demo: { cappy: true,
        board: { map: 'AABBBAABBBAACCCDDCCCDDCCC', clues: compass ? { 12: '02' } : {} },
        solution: compass ? [2, 22] : [0, 12, 21], code: 'døme' },
      explanation: [compass ? 'Frå midten er det to steg både opp og ned til eit dyr.' :
        'Desse dyra står langt nok frå kvarandre. Det er lov å stå på same diagonal med mellomrom.']
    }] };
  }
  Sudoku.cappy = { variants, parse, config, link, address, describe, render, guide };
})(globalThis.Sudoku);
