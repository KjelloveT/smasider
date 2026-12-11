(function (root) {
  'use strict';

  const G = root.BoxGeometry;
  const namespace = 'http://www.w3.org/2000/svg';

  function svg(name, attributes, parent, text) {
    const element = document.createElementNS(namespace, name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    if (text !== undefined) element.textContent = text;
    parent.append(element);
    return element;
  }

  const polygon = points => points.map(point => point.join(',')).join(' ');
  const compound = paths => paths.map(path => 'M' + polygon(path) + 'Z').join(' ');

  function drawBoard(surface) {
    const { W, D, M } = G;
    const defs = svg('defs', {}, surface);
    const shade = svg('linearGradient', { id: 'sheet-fill', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
    svg('stop', { offset: '0%', 'stop-color': '#f9e7bf' }, shade);
    svg('stop', { offset: '100%', 'stop-color': '#efd2a0' }, shade);
    svg('rect', { width: W, height: D, class: 'bm-sheet-board' }, surface);

    const grid = [];
    const ticks = [];
    for (let x = 0; x <= W; x += 10) {
      if (x && x < W) grid.push(`M${x} 0v${D}`);
      const major = x % 50 === 0;
      ticks.push(`M${x} -3v${major ? -5 : -2}`);
      if (major) svg('text', { x, y: -11, 'text-anchor': 'middle', class: 'bm-ruler-number' }, surface, x);
    }
    for (let y = 0; y <= D; y += 10) {
      if (y && y < D) grid.push(`M0 ${y}h${W}`);
      const major = y % 50 === 0;
      ticks.push(`M-3 ${y}h${major ? -5 : -2}`);
      if (major) {
        svg('text', { x: -11, y, 'text-anchor': 'end', 'dominant-baseline': 'central', class: 'bm-ruler-number' }, surface, y);
      }
    }
    svg('text', { x: -11, y: -11, 'text-anchor': 'end', class: 'bm-ruler-number' }, surface, 'mm');
    svg('path', { d: grid.join(' '), class: 'bm-sheet-grid' }, surface);
    svg('path', { d: ticks.join(' '), class: 'bm-ruler' }, surface);
    svg('rect', { x: M, y: M, width: W - 2 * M, height: D - 2 * M, class: 'bm-sheet-margin' }, surface);
  }

  function drawDecoration(part, surface) {
    const group = svg('g', { class: 'bm-sheet-decoration' }, surface);
    for (const hole of part.patternCuts ?? []) {
      svg('polygon', {
        points: polygon(hole), class: 'bm-sheet-pattern bm-cut-outline', 'data-pattern': 'applied'
      }, group);
    }
    for (const fill of part.fills || []) {
      svg('path', { d: compound(fill), fill: '#23160c', 'fill-rule': 'evenodd' }, group);
    }
    for (const cut of part.cuts || []) {
      svg('polygon', { points: polygon(cut), fill: '#fff7e7', class: 'bm-cut-outline' }, group);
    }
    for (const glyph of part.letters || []) {
      const vector = glyph.mode === 'vector';
      svg('path', {
        d: root.BoxFonts.svg(glyph.paths), fill: vector ? 'none' : '#23160c',
        stroke: vector ? '#124c9b' : 'none', 'stroke-width': '.38'
      }, group);
    }
  }

  function drawSheet(host, parts, selected) {
    const focusedPart = host.contains(document.activeElement) ? document.activeElement.dataset.editPart : null;
    host.replaceChildren();
    if (!parts) return null;

    const surface = svg('svg', {
      viewBox: [-29, -21, G.W + 43, G.D + 32].join(' '),
      role: 'group', 'aria-label': 'Skjereplate i millimeter'
    }, host);
    drawBoard(surface);
    for (const part of parts) {
      const group = svg('g', {
        class: 'bm-sheet-part', role: 'button', tabindex: 0,
        'aria-label': part.name, 'aria-pressed': String(selected === part.id)
      }, surface);
      group.dataset.editPart = part.id;
      const points = polygon(part.points);
      svg('polygon', { points, class: 'bm-cut-outline' }, group);
      svg('title', {}, group, part.name);
      drawDecoration(part, group);
      svg('polygon', { points, class: 'bm-sheet-selection' }, group);
      if (focusedPart === part.id) group.focus({ preventScroll: true });
    }
    return surface;
  }

  function drawFacePicker(host, parts) {
    const shortNames = {
      base: 'Botn', 'cap-1': 'Langkant 1', 'cap-2': 'Langkant 2',
      'cap-3': 'Kortkant 1', 'cap-4': 'Kortkant 2'
    };
    const focused = host.contains(document.activeElement) ? document.activeElement.dataset.facePart : null;
    host.replaceChildren(...parts.map(part => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.facePart = part.id;
      button.className = 'vp-button vp-button--compact vp-button--quiet';
      button.setAttribute('aria-label', part.name);
      button.setAttribute('aria-pressed', 'false');
      button.title = part.name;
      const pad = Math.max(part.w, part.h) * .055;
      const thumb = svg('svg', {
        class: 'bm-face-thumb', 'aria-hidden': 'true',
        viewBox: [-pad, -pad, part.w + 2 * pad, part.h + 2 * pad].join(' ')
      }, button);
      const outline = root.BoxDecor.wall(part) ?
        part.points.map(([x, y]) => [part.w - x, part.h - y]) : part.points;
      svg('polygon', { points: polygon(outline) }, thumb);
      const caption = document.createElement('span');
      caption.textContent = shortNames[part.id] ?? (part.id === 'lid' && part.name !== 'Skyvelok' ? 'Topplate til loket' : part.name);
      button.append(caption);
      return button;
    }));
    root.VyrdepilDesign.initSelections(host);
    if (focused) [...host.children].find(button => button.dataset.facePart === focused)?.focus({ preventScroll: true });
  }

  function setFaceChoice(host, id) {
    for (const button of host.children) button.setAttribute('aria-pressed', String(button.dataset.facePart === id));
  }

  root.BoxPreview = { svg, polygon, compound, drawSheet, drawFacePicker, setFaceChoice };
})(window);
