/* Éin vektorteiknar for spel, opplæring, PNG og utskrift. */
(function (Sudoku) {
  'use strict';

  const { makeLayout, symbol } = Sudoku.puzzles;
  const ns = 'http://www.w3.org/2000/svg';
  const frameWidth = 0.066;
  const margin = 0.059;
  const operations = { '+': '+', '-': '−', x: '×', '/': '÷' };
  const ink = '#142820';
  const screen = { paper: '#fffdf5', grid: '#a1a89d', clue: '#35594c', guide: '#f4e6b8', correct: '#d4ecc8' };
  const paper = { paper: '#ffffff', grid: '#929b92', clue: '#30463a', guide: '#f2edda', correct: '#dcead5' };

  function node(name, attrs, text) {
    const element = document.createElementNS(ns, name);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function position(cell, width) {
    return [cell % width, Math.floor(cell / width)];
  }

  function frame(puzzle, focus = -1) {
    const layout = makeLayout(puzzle.variant, puzzle.regions);
    const board = focus >= 0 ? layout.boards[focus] : { x: 0, y: 0 };
    const span = focus >= 0 ? layout.size : layout.width;
    const gutter = puzzle.variant === 'sandwich' ? 0.74 : 0;
    return {
      x: board.x, y: board.y, span,
      left: board.x - gutter - margin, top: board.y - gutter - margin,
      extent: span + gutter + 2 * margin
    };
  }

  function cropFrame(cells, width) {
    const points = cells.map(cell => position(cell, width));
    const columns = points.map(([x]) => x);
    const rows = points.map(([, y]) => y);
    const pad = 0.12;
    const x = Math.min(...columns);
    const y = Math.min(...rows);
    return { left: x - pad, top: y - pad,
      width: Math.max(...columns) - x + 1 + pad * 2, height: Math.max(...rows) - y + 1 + pad * 2 };
  }

  function rect(x, y, width, height, attrs = {}) {
    return node('rect', { x, y, width, height, ...attrs });
  }

  function lines(segments, attrs) {
    return node('path', { d: [...segments].join(' '), fill: 'none', ...attrs });
  }

  function edges(x, y, columns) {
    const cell = y * columns + x;
    return [
      [x > 0 ? cell - 1 : -1, 'M' + x + ' ' + y + 'v1'],
      [x < columns - 1 ? cell + 1 : -1, 'M' + (x + 1) + ' ' + y + 'v1'],
      [y > 0 ? cell - columns : -1, 'M' + x + ' ' + y + 'h1'],
      [y < columns - 1 ? cell + columns : -1, 'M' + x + ' ' + (y + 1) + 'h1']
    ];
  }

  function grid(svg, puzzle, layout, bounds, colors) {
    const { width, active, cells, boxes } = layout;
    const inside = new Set();
    const outside = new Set();
    const sections = new Set();
    for (const cell of cells) {
      for (const [next, path] of edges(...position(cell, width), width)) {
        if (active[next]) inside.add(path);
        else outside.add(path);
      }
    }
    const groups = layout.variant.family === 'math'
      ? puzzle.clues.filter(clue => clue.type === 'cage') : boxes;
    for (const { cells: region } of groups) {
      const regionCells = new Set(region);
      for (const cell of region) {
        for (const [next, path] of edges(...position(cell, width), width)) {
          if (active[next] && !regionCells.has(next)) sections.add(path);
        }
      }
    }
    svg.append(lines(inside, { stroke: colors.grid, 'stroke-width': 0.016 }),
      lines(sections, { stroke: ink, 'stroke-width': 0.044, 'stroke-linecap': 'square' }));
    if (width === 21 && bounds.span === width) {
      svg.append(lines(outside, { stroke: ink, 'stroke-width': frameWidth, 'stroke-linecap': 'square' }));
    } else {
      svg.append(rect(bounds.x, bounds.y, bounds.span, bounds.span, {
        fill: 'none', stroke: ink, 'stroke-width': frameWidth, rx: 0.093
      }));
    }
  }

  function cageLabel(clue, variant, hideOperation = false) {
    return String(clue.total) + (variant !== 'killer' && !hideOperation ? operations[clue.operation] || '' : '');
  }

  function killerOutline(cells, width, colors) {
    const inset = 0.086;
    const members = new Set(cells);
    const parts = [];
    const add = (x1, y1, x2, y2) => parts.push('M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2);
    for (const cell of cells) {
      const [x, y] = position(cell, width);
      const left = x === 0 || !members.has(cell - 1);
      const right = x === width - 1 || !members.has(cell + 1);
      const top = !members.has(cell - width);
      const bottom = !members.has(cell + width);
      if (top) add(x + (left ? inset : 0), y + inset, x + 1 - (right ? inset : 0), y + inset);
      if (bottom) add(x + (left ? inset : 0), y + 1 - inset, x + 1 - (right ? inset : 0), y + 1 - inset);
      if (left) add(x + inset, y + (top ? inset : 0), x + inset, y + 1 - (bottom ? inset : 0));
      if (right) add(x + 1 - inset, y + (top ? inset : 0), x + 1 - inset, y + 1 - (bottom ? inset : 0));
    }
    return lines(parts, { stroke: colors.clue, 'stroke-width': 0.024, 'stroke-dasharray': '.09 .044',
      'stroke-linecap': 'round' });
  }

  function polyline(points, attrs) {
    return node('polyline', { points: points.map(point => point.join(',')).join(' '),
      fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attrs });
  }

  function circle([cx, cy], r, attrs) {
    return node('circle', { cx, cy, r, ...attrs });
  }

  function center(cell, layout) {
    return position(cell, layout.width).map(axis => axis + 0.5);
  }

  function drawPath(svg, clue, points, colors) {
    const [start, ...rest] = points;
    const tip = rest[rest.length - 1];
    if (clue.type === 'thermo') {
      svg.append(polyline(points, { stroke: colors.clue, 'stroke-opacity': 0.32, 'stroke-width': 0.15 }),
        circle(start, 0.235, { fill: colors.paper, stroke: colors.clue, 'stroke-width': 0.037 }));
      return;
    }
    const [fromX, fromY] = points[points.length - 2];
    const angle = Math.atan2(tip[1] - fromY, tip[0] - fromX);
    const arrow = [tip[0] - 0.22 * Math.cos(angle), tip[1] - 0.22 * Math.sin(angle)];
    const wing = side => [arrow[0] - 0.2 * Math.cos(angle + side), arrow[1] - 0.2 * Math.sin(angle + side)];
    const stroke = { stroke: colors.clue, 'stroke-width': 0.046 };
    svg.append(polyline([...points.slice(0, -1), arrow], stroke), polyline([wing(-0.58), arrow, wing(0.58)], stroke),
      circle(start, 0.275, { fill: colors.paper, ...stroke }));
  }

  function drawClue(svg, clue, layout, colors) {
    if (clue.type === 'cage') {
      if (layout.variant.id === 'killer') svg.append(killerOutline(clue.cells, layout.width, colors));
      return;
    }
    const points = clue.cells.map(cell => center(cell, layout));
    if (clue.type === 'thermo' || clue.type === 'arrow') {
      drawPath(svg, clue, points, colors);
    } else if (clue.type === 'dot') {
      const location = points[0].map((axis, index) => (axis + points[1][index]) / 2);
      svg.append(circle(location, 0.103, { fill: clue.color === 'white' ? '#fff' : ink,
        stroke: ink, 'stroke-width': 0.032 }));
    } else if (clue.type === 'sandwich') {
      const [x, y] = points[0];
      svg.append(node('text', { x: clue.direction === 'row' ? -0.36 : x,
        y: (clue.direction === 'row' ? y : -0.36) + 0.112,
        'text-anchor': 'middle', 'font-size': 0.34, 'font-weight': 750 }, String(clue.total)));
    }
  }

  function labelCells(puzzle) {
    return new Set(puzzle.clues.filter(clue => clue.type === 'cage').map(clue => Math.min(...clue.cells)));
  }

  function drawLabels(svg, puzzle, layout, colors, largeCageLabels) {
    const killer = puzzle.variant === 'killer';
    const enlarged = largeCageLabels && (killer || puzzle.variant === 'math9');
    for (const clue of puzzle.clues) {
      if (clue.type !== 'cage') continue;
      const [x, y] = position(Math.min(...clue.cells), layout.width);
      const label = cageLabel(clue, puzzle.variant, puzzle.hideOperation);
      if (killer) {
        const width = 0.06 + label.length * (enlarged ? 0.195 : 0.148);
        svg.append(rect(x + 0.097, y + (enlarged ? 0.065 : 0.097), width, enlarged ? 0.27 : 0.22,
          { fill: colors.paper, rx: 0.022 }));
      }
      // Fast textLength strekkjer òg korte tal. Behald forma på teikna,
      // og skaler berre ned lange etikettar som treng meir plass.
      const size = enlarged ? 0.325 : 0.248;
      const fontSize = puzzle.variant === 'math9' && label.length > 4 ? Math.min(size, 1.25 / label.length) : size;
      svg.append(node('text', { x: x + 0.12, y: y + (enlarged ? 0.31 : 0.29),
        'font-size': fontSize, 'font-weight': 750, 'data-cage-label': '' }, label));
    }
  }

  function highlight(svg, width, fills) {
    const layer = svg.querySelector('[data-board-shading]');
    layer.replaceChildren(...[...fills].map(([cell, color]) =>
      rect(...position(cell, width), 1, 1, { fill: color })));
  }

  function render(puzzle, options = {}) {
    const { values = puzzle.givens, focus = -1, emphasis = [], target = -1, success = false,
      showSolution = false, caption, crop, move, forPrint = false, largeCageLabels = false } = options;
    const colors = forPrint ? paper : screen;
    const layout = makeLayout(puzzle.variant, puzzle.regions);
    const bounds = frame(puzzle, focus);
    const view = crop ? cropFrame(crop, layout.width)
      : { left: bounds.left, top: bounds.top, width: bounds.extent, height: bounds.extent };
    const viewBox = [view.left, view.top, view.width, view.height].join(' ');
    const svg = node('svg', {
      viewBox,
      width: Math.ceil(view.width * 72), height: Math.ceil(view.height * 72),
      'font-family': 'system-ui, sans-serif', fill: '#000', class: 'sdk-rendered-board'
    });
    if (caption) {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', caption);
    } else svg.setAttribute('aria-hidden', 'true');

    // Eit eige utsnitt klipper bort resten av brettet, òg når figuren har
    // ekstra plass på sidene i eit kort eller i ei utskriftsrute.
    const surface = crop ? node('svg', {
      x: view.left, y: view.top, width: view.width, height: view.height, viewBox, overflow: 'hidden'
    }) : svg;
    if (crop) svg.append(surface);
    surface.append(rect(view.left, view.top, view.width, view.height, { fill: colors.paper, rx: 0.11 }),
      node('g', { 'data-board-shading': '' }));
    const fills = new Map(emphasis.map(cell => [cell, colors.guide]));
    if (success && target !== -1) fills.set(target, colors.correct);
    if (fills.size) highlight(svg, layout.width, fills);

    if (layout.variant.id === 'diagonal') {
      surface.append(lines(['M.10 .10L8.9 8.9', 'M8.9 .10L.10 8.9'],
        { stroke: colors.clue, 'stroke-width': 0.044, 'stroke-dasharray': '.12 .067', 'stroke-opacity': 0.72 }));
    }
    grid(surface, puzzle, layout, bounds, colors);
    for (const clue of puzzle.clues) drawClue(surface, clue, layout, colors);

    if (move) {
      surface.append(polyline(move.map(cell => center(cell, layout)), {
        stroke: colors.clue, 'stroke-width': 0.057, 'stroke-dasharray': '.11 .077', 'stroke-opacity': 0.62
      }));
    }
    const labels = labelCells(puzzle);
    if (target !== -1) {
      const [x, y] = position(target, layout.width);
      const top = labels.has(target) ? 0.33 : 0.095;
      surface.append(rect(x + 0.095, y + top, 0.81, 0.905 - top, {
        fill: 'none', stroke: success ? '#3f6b44' : '#724a20', 'stroke-width': 0.046, rx: 0.075,
        'data-board-target': ''
      }));
    }
    drawLabels(surface, puzzle, layout, colors, largeCageLabels);

    if (values) {
      const baseline = labels.size ? 0.77 : 0.69;
      for (const cell of layout.cells) {
        if (!values[cell]) continue;
        const [x, y] = position(cell, layout.width);
        const given = !showSolution || puzzle.givens[cell];
        surface.append(node('text', { x: x + 0.5, y: y + baseline,
          'font-size': 0.54, 'font-weight': given ? 750 : 550,
          'text-anchor': 'middle', 'data-board-value': cell }, symbol(values[cell])));
      }
    }
    return svg;
  }

  Sudoku.draw = { frame, render, highlight, labelCells, cageLabel, element: node };
})(globalThis.Sudoku);
