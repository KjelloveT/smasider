/* Version 1 shares the exact visible definition. Keep its layout and clue
   semantics when introducing a future format. Never serialise play state. */
(function (Sudoku) {
  'use strict';

  const { variants, makeLayout, levelsFor, symbols } = Sudoku.puzzles;
  const prefix = '#oppgave=';
  const version = '1.';
  const maxLength = 8192;

  function range(value, min, max) {
    return Number.isInteger(value) && value >= min && value <= max;
  }

  function list(value, min, max = min) {
    return Array.isArray(value) && range(value.length, min, max);
  }

  function validCells(cells, layout, min, max) {
    return list(cells, min, max) && new Set(cells).size === cells.length
      && cells.every(cell => range(cell, 0, layout.active.length - 1) && layout.active[cell]);
  }

  function connected(cells, layout) {
    const reached = new Set([cells[0]]);
    for (const cell of reached) {
      for (const next of layout.adjacent[cell]) if (cells.includes(next)) reached.add(next);
    }
    return reached.size === cells.length;
  }

  function partition(parts, layout) {
    const covered = parts.flat();
    return covered.length === layout.cells.length && new Set(covered).size === covered.length;
  }

  function packClues(puzzle) {
    return puzzle.clues.map(clue => {
      if (clue.type === 'cage') {
        return puzzle.hideOperation ? [clue.cells, clue.total] : [clue.cells, clue.total, clue.operation];
      }
      if (clue.type === 'sandwich') return [clue.cells, clue.total];
      if (clue.type === 'dot') return [clue.cells, clue.color];
      return [clue.cells];
    });
  }

  function decodeCages(layout, records, hidden) {
    const killer = layout.variant.id === 'killer';
    const clues = [];
    for (const item of records) {
      if (!list(item, hidden ? 2 : 3)) return null;
      const [cells, total, operation] = item;
      if (!validCells(cells, layout, 1, killer ? 4 : 5) || !connected(cells, layout)) return null;
      const ops = cells.length === 1 ? ['='] : killer ? ['+'] : cells.length === 2
        ? ['+', 'x', '-', '/'] : ['+', 'x'];
      const max = killer ? cells.length * layout.size : cells.length === 1 ? layout.size
        : layout.size ** cells.length;
      if (!range(total, 1, max) || (!hidden && !ops.includes(operation))) return null;
      clues.push({ type: 'cage', cells, total, ...(!hidden && { operation }) });
    }
    return partition(clues.map(clue => clue.cells), layout) ? clues : null;
  }

  function decodePaths(layout, records, type) {
    if (!list(records, 1, 6)) return null;
    const used = new Set();
    const clues = [];
    for (const item of records) {
      if (!list(item, 1)) return null;
      const [cells] = item;
      if (!validCells(cells, layout, 3, 4) || !cells.every((cell, i) =>
        !used.has(cell) && (!i || layout.adjacent[cells[i - 1]].includes(cell)))) return null;
      cells.forEach(cell => used.add(cell));
      clues.push({ type, cells });
    }
    return clues;
  }

  function decodeDots(layout, records) {
    if (!list(records, 1, 24)) return null;
    const used = new Set();
    const clues = [];
    for (const item of records) {
      if (!list(item, 2)) return null;
      const [cells, color] = item;
      if (!validCells(cells, layout, 2) || !layout.adjacent[cells[0]].includes(cells[1])
        || !['white', 'black'].includes(color)) return null;
      const edge = [...cells].sort((a, b) => a - b).join(',');
      if (used.has(edge)) return null;
      used.add(edge);
      clues.push({ type: 'dot', cells, color });
    }
    return clues;
  }

  function decodeSandwiches(layout, records) {
    const groups = layout.groups.filter(group => group.type === 'row' || group.type === 'column');
    if (!list(records, groups.length)) return null;
    const lines = new Map(groups.map(group => [group.cells.join(','), group.type]));
    const clues = [];
    for (const item of records) {
      if (!list(item, 2)) return null;
      const [cells, total] = item;
      if (!validCells(cells, layout, 9) || !range(total, 0, 35)) return null;
      const line = cells.join(',');
      const direction = lines.get(line);
      if (!direction) return null;
      lines.delete(line);
      clues.push({ type: 'sandwich', cells, total, direction });
    }
    return clues;
  }

  function unpack(data) {
    if (!list(data, 6)) return null;
    const [variant, level, start, hidden, regions, records] = data;
    if (typeof variant !== 'string' || !Object.hasOwn(variants, variant) || !levelsFor(variant).includes(level)) return null;
    const layout = makeLayout(variant);
    if (hidden !== 0 && !(hidden === 1 && layout.variant.family === 'math')) return null;
    if (typeof start !== 'string' || start.length !== layout.active.length || !/^[0-9A-G]+$/.test(start)) return null;
    const givens = Array.from(start, digit => digit === '0' ? 0 : symbols.indexOf(digit) + 1);
    if (!layout.cells.some(cell => !givens[cell])
      || givens.some((value, cell) => value > (layout.active[cell] ? layout.size : 0))) return null;
    if (variant === 'jigsaw') {
      if (!list(regions, 9) || !regions.every(cells => validCells(cells, layout, 9) && connected(cells, layout))
        || !partition(regions, layout)) return null;
    } else if (!list(regions, 0)) return null;
    if (!list(records, 0, layout.cells.length)) return null;
    let clues = null;
    if (layout.variant.family === 'math' || variant === 'killer') clues = decodeCages(layout, records, hidden);
    else if (variant === 'arrow' || variant === 'thermo') clues = decodePaths(layout, records, variant);
    else if (variant === 'kropki') clues = decodeDots(layout, records);
    else if (variant === 'sandwich') clues = decodeSandwiches(layout, records);
    else if (!records.length) clues = [];
    return clues && { variant, level, givens, clues, ...(hidden && { hideOperation: true }),
      ...(regions.length && { regions }) };
  }

  function encode(puzzle) {
    const start = puzzle.givens.map(value => symbols[value - 1] || '0').join('');
    const data = [puzzle.variant, puzzle.level, start, puzzle.hideOperation ? 1 : 0, puzzle.regions || [], packClues(puzzle)];
    if (!unpack(data)) return null;
    const token = btoa(JSON.stringify(data)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const hash = prefix + version + token;
    return hash.length <= maxLength ? hash : null;
  }

  function matches(hash) {
    return hash.startsWith(prefix);
  }

  function decode(hash) {
    if (hash.length > maxLength || !hash.startsWith(prefix + version)) return null;
    const token = hash.slice((prefix + version).length);
    if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
    try {
      return unpack(JSON.parse(atob(token.replace(/-/g, '+').replace(/_/g, '/'))));
    } catch {
      return null;
    }
  }

  Sudoku.share = { encode, decode, matches };
})(globalThis.Sudoku);
