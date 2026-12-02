/* Brettstrekane på skjerm, i PNG og på papir kjem frå same geometri. */
(function (Sudoku) {
  'use strict';

  const { makeLayout, symbol } = Sudoku.puzzles;
  const margin = 0.055;
  const operations = { '+': '+', '-': '−', 'x': '×', '/': '÷' };
  const font = 'system-ui, sans-serif';

  function frame(puzzle, focus = -1) {
    const layout = makeLayout(puzzle.variant, puzzle.regions);
    const board = focus >= 0 ? layout.boards[focus] : { x: 0, y: 0 };
    const span = focus >= 0 ? layout.size : layout.width;
    const gutter = puzzle.variant === 'sandwich' ? 0.77 : 0;
    return {
      x: board.x, y: board.y, span,
      left: board.x - gutter - margin, top: board.y - gutter - margin,
      extent: span + gutter + 2 * margin
    };
  }

  function position(cell, width) {
    return [cell % width, Math.floor(cell / width)];
  }

  function segment(ctx, x1, y1, x2, y2) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }

  function cageLabel(clue, variant) {
    return String(clue.total) + (variant !== 'killer' ? operations[clue.operation] || '' : '');
  }

  function drawCage(ctx, clue, layout) {
    const math = layout.variant.family === 'math';
    const inset = math ? 0.047 : 0.086;
    const cells = new Set(clue.cells);
    ctx.save();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = math ? 0.039 : 0.025;
    if (!math) ctx.setLineDash([0.085, 0.051]);
    ctx.beginPath();
    for (const cell of cells) {
      const [x, y] = position(cell, layout.width);
      const left = x === 0 || !cells.has(cell - 1);
      const right = x === layout.width - 1 || !cells.has(cell + 1);
      const top = !cells.has(cell - layout.width);
      const bottom = !cells.has(cell + layout.width);
      if (top) segment(ctx, x + (left ? inset : 0), y + inset, x + 1 - (right ? inset : 0), y + inset);
      if (bottom) segment(ctx, x + (left ? inset : 0), y + 1 - inset, x + 1 - (right ? inset : 0), y + 1 - inset);
      if (left) segment(ctx, x + inset, y + (top ? inset : 0), x + inset, y + 1 - (bottom ? inset : 0));
      if (right) segment(ctx, x + 1 - inset, y + (top ? inset : 0), x + 1 - inset, y + 1 - (bottom ? inset : 0));
    }
    ctx.stroke();
    const [x, y] = position(Math.min(...clue.cells), layout.width);
    const text = cageLabel(clue, layout.variant.id);
    ctx.font = '700 0.24px ' + font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 0.08, y + 0.105, ctx.measureText(text).width + 0.065, 0.23);
    ctx.fillStyle = '#000';
    ctx.fillText(text, x + 0.115, y + 0.226);
    ctx.restore();
  }

  function drawPath(ctx, clue, points) {
    const [start, ...rest] = points;
    const tip = rest[rest.length - 1];
    const thermo = clue.type === 'thermo';
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = thermo ? '#969696' : '#454545';
    ctx.lineWidth = thermo ? 0.125 : 0.047;
    ctx.beginPath();
    ctx.moveTo(...start);
    for (const point of rest) ctx.lineTo(...point);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(start[0], start[1], thermo ? 0.233 : 0.277, 0, Math.PI * 2);
    ctx.fillStyle = thermo ? '#d0d0d0' : '#fff';
    ctx.fill();
    ctx.lineWidth = 0.047;
    ctx.stroke();
    if (!thermo) {
      const [fromX, fromY] = points[points.length - 2];
      const angle = Math.atan2(tip[1] - fromY, tip[0] - fromX);
      ctx.beginPath();
      for (const side of [-0.56, 0.56]) {
        segment(ctx, ...tip, tip[0] - 0.21 * Math.cos(angle + side), tip[1] - 0.21 * Math.sin(angle + side));
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawClue(ctx, clue, layout) {
    if (clue.type === 'cage') {
      drawCage(ctx, clue, layout);
      return;
    }
    const points = clue.cells.map(cell => position(cell, layout.width).map(axis => axis + 0.5));
    if (clue.type === 'thermo' || clue.type === 'arrow') {
      drawPath(ctx, clue, points);
    } else if (clue.type === 'dot') {
      ctx.beginPath();
      ctx.arc((points[0][0] + points[1][0]) / 2, (points[0][1] + points[1][1]) / 2, 0.105, 0, Math.PI * 2);
      ctx.fillStyle = clue.color === 'white' ? '#fff' : '#000';
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 0.033;
      ctx.stroke();
    } else if (clue.type === 'sandwich') {
      const [x, y] = points[0];
      ctx.font = '700 0.34px ' + font;
      ctx.fillStyle = '#000';
      ctx.fillText(String(clue.total), clue.direction === 'row' ? -0.36 : x, clue.direction === 'row' ? y : -0.36);
    }
  }

  function drawGrid(ctx, layout) {
    const { width, cells, boxes, active } = layout;
    ctx.beginPath();
    for (const cell of cells) {
      const [x, y] = position(cell, width);
      ctx.rect(x, y, 1, 1);
    }
    ctx.strokeStyle = '#767676';
    ctx.lineWidth = 0.018;
    ctx.stroke();
    ctx.beginPath();
    // Cover the outside even when the variant has no ordinary boxes.
    for (const cell of cells) {
      const [x, y] = position(cell, width);
      if (y === 0 || !active[cell - width]) segment(ctx, x, y, x + 1, y);
      if (y === width - 1 || !active[cell + width]) segment(ctx, x, y + 1, x + 1, y + 1);
      if (x === 0 || !active[cell - 1]) segment(ctx, x, y, x, y + 1);
      if (x === width - 1 || !active[cell + 1]) segment(ctx, x + 1, y, x + 1, y + 1);
    }
    for (const group of boxes) {
      const members = new Set(group.cells);
      for (const cell of group.cells) {
        const [x, y] = position(cell, width);
        if (!members.has(cell - width)) segment(ctx, x, y, x + 1, y);
        if (!members.has(cell + width)) segment(ctx, x, y + 1, x + 1, y + 1);
        if (!x || !members.has(cell - 1)) segment(ctx, x, y, x, y + 1);
        if (x === width - 1 || !members.has(cell + 1)) segment(ctx, x + 1, y, x + 1, y + 1);
      }
    }
    ctx.strokeStyle = '#13201a';
    ctx.lineWidth = 0.063;
    ctx.stroke();
  }

  function paint(canvas, puzzle, options = {}) {
    const { values = puzzle.givens, focus = -1, unit = 58, emphasis = [], target = -1, showSolution = false } = options;
    const layout = makeLayout(puzzle.variant, puzzle.regions);
    const bounds = frame(puzzle, focus);
    canvas.width = canvas.height = Math.ceil(bounds.extent * unit);
    const ctx = canvas.getContext('2d');
    const scale = canvas.width / bounds.extent;
    ctx.scale(scale, scale);
    ctx.translate(-bounds.left, -bounds.top);
    ctx.fillStyle = '#fff';
    ctx.fillRect(bounds.left, bounds.top, bounds.extent, bounds.extent);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineCap = 'square';

    for (const cell of emphasis) {
      ctx.fillStyle = '#efe3bb';
      ctx.fillRect(...position(cell, layout.width), 1, 1);
    }
    if (layout.variant.id === 'diagonal') {
      ctx.beginPath();
      ctx.setLineDash([0.10, 0.075]);
      ctx.strokeStyle = '#777';
      ctx.lineWidth = 0.043;
      segment(ctx, 0.06, 0.06, 8.94, 8.94);
      segment(ctx, 8.94, 0.06, 0.06, 8.94);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawGrid(ctx, layout);
    for (const clue of puzzle.clues) drawClue(ctx, clue, layout);
    if (target !== -1) {
      const [x, y] = position(target, layout.width);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 0.068;
      ctx.strokeRect(x + 0.11, y + 0.11, 0.78, 0.78);
    }
    if (!values) return;
    const labels = labelCells(puzzle);
    for (const cell of layout.cells) {
      if (!values[cell]) continue;
      const [x, y] = position(cell, layout.width);
      const given = !showSolution || puzzle.givens[cell];
      ctx.font = (given ? '750 ' : '500 ') + (labels.has(cell) ? '0.46px ' : '0.54px ') + font;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 0.055;
      ctx.strokeText(symbol(values[cell]), x + 0.5, y + (labels.has(cell) ? 0.64 : 0.54));
      ctx.fillStyle = '#000';
      ctx.fillText(symbol(values[cell]), x + 0.5, y + (labels.has(cell) ? 0.64 : 0.54));
    }
  }

  function labelCells(puzzle) {
    return new Set(puzzle.clues.filter(clue => clue.type === 'cage').map(clue => Math.min(...clue.cells)));
  }
  Sudoku.draw = { frame, paint, labelCells, cageLabel };
})(globalThis.Sudoku);
