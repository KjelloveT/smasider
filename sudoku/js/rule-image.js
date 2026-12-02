/* Gjer dei same reglane og døma som i heftet om til ei side for PNG. */
(function (Sudoku) {
  'use strict';

  const width = 1440;
  const margin = 64;
  const bodyWidth = width - margin * 2;
  const font = 'system-ui, sans-serif';
  const { element } = Sudoku.draw;

  function render(guide) {
    const svg = element('svg', { width, 'font-family': font, fill: '#000' });
    const measure = document.createElement('canvas').getContext('2d');

    function text(copy, x, top, maxWidth, size = 30, weight = 450) {
      measure.font = weight + ' ' + size + 'px ' + font;
      const lines = [];
      let line = '';
      for (const word of copy.split(/\s+/)) {
        const candidate = line ? line + ' ' + word : word;
        if (line && measure.measureText(candidate).width > maxWidth) {
          lines.push(line);
          line = word;
        } else line = candidate;
      }
      if (line) lines.push(line);
      const leading = Math.ceil(size * 1.36);
      svg.append(...lines.map((part, index) => element('text', {
        x, y: top + size + index * leading, 'font-size': size, 'font-weight': weight
      }, part)));
      return top + lines.length * leading;
    }

    function list(items, top, numbered = false) {
      let y = top;
      for (const [index, item] of items.entries()) {
        text(numbered ? (index + 1) + '.' : '•', margin, y, 40);
        y = text(item, margin + 42, y, bodyWidth - 42) + 9;
      }
      return y;
    }

    let y = text(guide.title, margin, margin, bodyWidth, 55, 780) + 30;
    y = list(guide.rules, y) + 22;
    if (guide.exampleTitle) y = text(guide.exampleTitle, margin, y, bodyWidth, 36, 720) + 19;

    const columns = guide.kind === 'basics' ? 3 : Math.min(guide.examples.length, 2);
    const gap = 38;
    const columnWidth = (bodyWidth - gap * (columns - 1)) / columns;
    const pictureHeight = guide.kind === 'math' ? 240 : guide.basename === 'samurai-sudoku' ? 480 : 320;
    for (let index = 0; index < guide.examples.length; index += columns) {
      const bottom = guide.examples.slice(index, index + columns).map((example, column) => {
        const x = margin + column * (columnWidth + gap);
        let top = text(example.title, x, y, columnWidth, 34, 720) + 15;
        const drawing = Sudoku.guides.picture(example.demo, {
          compact: example.compact, forPrint: true, decorative: true
        });
        for (const [key, value] of Object.entries({ x, y: top, width: columnWidth, height: pictureHeight })) {
          drawing.setAttribute(key, value);
        }
        svg.append(drawing);
        top += pictureHeight + 18;
        for (const line of example.explanation) top = text(line, x, top, columnWidth, 28);
        return example.demo.equation ? text(example.demo.equation, x, top + 8, columnWidth, 30, 750) : top;
      });
      y = Math.max(...bottom) + 32;
    }

    if (guide.strategy) {
      y = text(guide.strategyTitle, margin, y, bodyWidth, 36, 720) + 15;
      y = list(guide.strategy, y, true);
      y = text(guide.note, margin, y + 15, bodyWidth);
    }

    const height = Math.ceil(y + margin);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', [0, 0, width, height].join(' '));
    svg.prepend(element('rect', { width, height, fill: '#fff' }));
    return svg;
  }

  Sudoku.ruleImage = { render };
})(globalThis.Sudoku);
