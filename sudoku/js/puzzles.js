/* Brettgeometri og variantar. Ei fysisk rute har same ID i alle gruppene sine. */
(function (global) {
  'use strict';

  const Sudoku = global.Sudoku ||= {};
  const symbols = '123456789ABCDEFG';
  const levels = { easy: 'Lett', medium: 'Middels', hard: 'Vanskeleg', extreme: 'Ekstrem' };
  const variants = Object.fromEntries([
    ['classic', 'Klassisk sudoku', 9, 3, 3],
    ['mini4', 'Mini-sudoku', 4, 2, 2, 'mini'],
    ['mini6', 'Mini-sudoku', 6, 3, 2, 'mini'],
    ['diagonal', 'Sudoku X', 9, 3, 3],
    ['jigsaw', 'Kaos-sudoku', 9, 0, 0],
    ['killer', 'Sum-sudoku', 9, 3, 3],
    ['math4', 'Mathdoku', 4, 0, 0, 'math'],
    ['math6', 'Mathdoku', 6, 0, 0, 'math'],
    ['math9', 'Mathdoku', 9, 0, 0, 'math'],
    ['thermo', 'Termometer-sudoku', 9, 3, 3],
    ['arrow', 'Pil-sudoku', 9, 3, 3],
    ['sandwich', 'Sandwich-sudoku', 9, 3, 3],
    ['knight', 'Sjakk-sudoku · springar', 9, 3, 3],
    ['king', 'Sjakk-sudoku · konge', 9, 3, 3],
    ['kropki', 'Prikk-sudoku', 9, 3, 3],
    ['samurai', 'Samurai-sudoku', 9, 3, 3],
    ['hexa', 'Hexadoku', 16, 4, 4]
  ].map(([id, name, size, boxWidth, boxHeight, family = id]) =>
    [id, { id, name, size, boxWidth, boxHeight, family }]));

  const samuraiBoards = [
    { x: 0, y: 0, name: 'Oppe til venstre' },
    { x: 12, y: 0, name: 'Oppe til høgre' },
    { x: 6, y: 6, name: 'Midten' },
    { x: 0, y: 12, name: 'Nede til venstre' },
    { x: 12, y: 12, name: 'Nede til høgre' }
  ];
  const orthogonal = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const kingMoves = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const knightMoves = [...kingMoves.map(([x, y]) => [2 * x, y]),
    ...kingMoves.map(([x, y]) => [x, 2 * y])];
  const layoutCache = new Map();

  function makeLayout(id, regions) {
    if (!regions && layoutCache.has(id)) return layoutCache.get(id);
    const variant = variants[id];
    const { size, boxWidth, boxHeight } = variant;
    const width = id === 'samurai' ? 21 : size;
    const active = new Uint8Array(width * width);
    const boards = id === 'samurai' ? samuraiBoards : [{ x: 0, y: 0, name: variant.name }];
    const groups = [];
    const sequence = Array.from({ length: size }, (_, index) => index);
    const indexOf = (x, y) => y * width + x;

    for (const board of boards) {
      const at = (x, y) => indexOf(board.x + x, board.y + y);
      for (const line of sequence) {
        const row = sequence.map(column => at(column, line));
        for (const cell of row) active[cell] = 1;
        groups.push({ type: 'row', cells: row });
        groups.push({ type: 'column', cells: sequence.map(y => at(line, y)) });
      }
      for (let top = 0; boxHeight && top < size; top += boxHeight) {
        for (let left = 0; left < size; left += boxWidth) {
          const cells = sequence.map(i => at(left + i % boxWidth, top + Math.floor(i / boxWidth)));
          groups.push({ type: 'box', cells });
        }
      }
    }
    if (id === 'diagonal') {
      groups.push({ type: 'diagonal', cells: sequence.map(i => indexOf(i, i)) });
      groups.push({ type: 'diagonal', cells: sequence.map(i => indexOf(size - i - 1, i)) });
    }
    if (id === 'jigsaw' && regions) {
      for (const cells of regions) groups.push({ type: 'region', cells });
    }

    const cells = [...active.keys()].filter(cell => active[cell]);
    const neighbors = (cell, offsets) => {
      const x = cell % width;
      const y = Math.floor(cell / width);
      return offsets.map(([dx, dy]) => [x + dx, y + dy])
        .filter(([col, row]) => col >= 0 && row >= 0 && col < width && row < width)
        .map(([col, row]) => indexOf(col, row)).filter(next => active[next]);
    };
    const adjacent = Array.from(active, (_, cell) => cell).map(cell => active[cell] ? neighbors(cell, orthogonal) : []);
    const peers = Array.from(active, () => new Set());
    for (const group of groups) {
      for (const cell of group.cells) {
        for (const other of group.cells) if (other !== cell) peers[cell].add(other);
      }
    }
    if (id === 'knight' || id === 'king') {
      for (const cell of cells) {
        for (const other of neighbors(cell, id === 'knight' ? knightMoves : kingMoves)) peers[cell].add(other);
      }
    }

    const layout = {
      variant, size, width, active, cells, boards, groups, adjacent,
      peers: peers.map(set => [...set]),
      boxes: groups.filter(group => group.type === 'box' || group.type === 'region')
    };
    if (!regions) layoutCache.set(id, layout);
    return layout;
  }

  function symbol(value) {
    return symbols[value - 1] || '';
  }

  function label(puzzle) {
    const { name, size, id } = variants[puzzle.variant];
    return id === 'samurai' ? name : name + ' ' + size + ' × ' + size;
  }

  function levelsFor(id) {
    return Object.hasOwn(variants, id) ? Object.keys(levels) : [];
  }

  function levelLabel(puzzle) {
    return levels[puzzle.level] + (puzzle.hideOperation ? ' · Skjult rekneart' : '');
  }

  const hiddenOperationRule = 'Skjult rekneart: Eit bur viser berre måltalet. Prøv addisjon eller multiplikasjon. '
    + 'I bur med to ruter kan du òg trekkje det minste talet frå det største eller dele det største på det minste. '
    + 'Eit bur med éi rute viser talet som skal stå der.';

  const hiddenLongOperationRule = 'Skjult rekneart: Eit bur viser berre måltalet. Prøv pluss, gonging eller minus. '
    + 'Deling er òg mogleg i eit bur med to ruter. Eit bur med éi rute viser talet direkte.';
  const longSubtractionRule = 'I eit minusbur trekkjer du summen av dei andre tala frå det største talet. '
    + 'Til dømes er 4 − 2 − 1 = 1.';

  function fingerprint(puzzle) {
    return [puzzle.variant, puzzle.givens.map(value => symbol(value) || '0').join(''),
      JSON.stringify(puzzle.regions || []), JSON.stringify(puzzle.hideOperation
        ? (puzzle.clues || []).map(({ type, cells, total }) => ({ type, cells, total }))
        : puzzle.clues || [])].join('|')
      + (puzzle.hideOperation ? '|skjult' : '') + (puzzle.longSubtraction ? '|minus-fleire' : '');
  }

  Sudoku.puzzles = { variants, levels, levelsFor, levelLabel, hiddenOperationRule, hiddenLongOperationRule,
    longSubtractionRule, makeLayout, symbol, symbols, label, fingerprint };
})(globalThis);
