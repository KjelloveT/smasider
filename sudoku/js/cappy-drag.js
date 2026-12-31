// Keep a stroke provisional until release. One call to commit = one undo step.
globalThis.CappyDrag = function (board, getAction, preview, commit, cancel, panViewport = () => null, tap = () => null) {
  let stroke;

  function clear() {
    const active = !!stroke;
    if (stroke?.shortPress) {
      clearTimeout(stroke.timer);
      board.classList.remove('holding');
    }
    stroke = null;
    return active;
  }

  function startPainting(s) {
    clearTimeout(s.timer);
    s.painting = true;
    board.classList.add('holding');
    preview(s.first, s.touch);
  }

  // Check release too: a quick flick may have no intermediate pointermove.
  function pendingTap(e) {
    const s = stroke;
    if (!s.shortPress || s.painting) return false;
    if (Math.hypot(e.clientX - s.x, e.clientY - s.y) <= 7) return true;
    // A finger can roll several pixels on release. In Kapy mode, wait for
    // a second cell before painting. A deliberate hold still marks one cell.
    if (s.touch) {
      const { left, top, width, height } = s.bounds;
      const col = Math.floor((e.clientX - left) * s.n / width);
      const row = Math.floor((e.clientY - top) * s.n / height);
      if (col === s.first % s.n && row === Math.floor(s.first / s.n)) return true;
    }
    startPainting(s);
    return false;
  }

  function extend(e) {
    const s = stroke;
    if (s.viewport) {
      s.viewport.scrollTo(s.left + s.x - e.clientX, s.top + s.y - e.clientY);
      return;
    }
    const { left, top, width, height } = s.bounds;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    // Sample between events too, so a fast swipe cannot skip whole cells.
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx) / width, Math.abs(dy) / height) * s.n * 3));
    for (let k = 1; k <= steps; k++) {
      const x = Math.floor((s.x + dx * k / steps - left) * s.n / width);
      const y = Math.floor((s.y + dy * k / steps - top) * s.n / height);
      if (x < 0 || x >= s.n || y < 0 || y >= s.n) continue;
      const i = y * s.n + x;
      if (s.visited.has(i)) continue;
      s.visited.add(i);
      if (s.visited.size === 2 && !s.painting && !s.erase) preview(s.first, s.touch);
      preview(i, s.touch, s.erase);
    }
    s.x = e.clientX;
    s.y = e.clientY;
  }

  board.onpointerdown = e => {
    if (stroke || !e.isPrimary) return;
    const viewport = panViewport();
    if (viewport) {
      if (e.button !== 0) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      stroke = { id: e.pointerId, viewport, x: e.clientX, y: e.clientY,
        left: viewport.scrollLeft, top: viewport.scrollTop };
      return;
    }
    const right = e.pointerType === 'mouse' && e.button === 2;
    const action = right ? 'cross' : getAction();
    const shortPress = action ? null : tap();
    if (!right && (e.button !== 0 || (!action && !shortPress))) return;
    const cell = e.target.closest?.('.cell') || e.target;
    const first = Array.prototype.indexOf.call(board.children, cell);
    if (first < 0) return;
    e.preventDefault();
    board.setPointerCapture(e.pointerId);
    stroke = { id: e.pointerId, first, erase: action === 'erase', touch: e.pointerType === 'touch', visited: new Set([first]), n: Math.sqrt(board.children.length),
      bounds: board.getBoundingClientRect(), x: e.clientX, y: e.clientY };
    if (stroke.erase) preview(first, stroke.touch, true);
    if (shortPress) {
      const s = stroke;
      s.shortPress = shortPress;
      s.timer = setTimeout(() => startPainting(s), 420);
    }
  };
  board.onpointermove = e => {
    if (stroke?.id !== e.pointerId || pendingTap(e)) return;
    extend(e);
  };
  board.onpointerup = e => {
    if (stroke?.id !== e.pointerId) return;
    const { visited, first, shortPress, erase } = stroke;
    if (pendingTap(e)) {
      clear();
      shortPress(first);
      return;
    }
    extend(e);
    clear();
    if (visited) commit(visited, first, !!shortPress, erase);
  };
  board.onpointercancel = board.onlostpointercapture = e => {
    if (stroke?.id !== e.pointerId) return;
    clear();
    cancel();
  };
  board.oncontextmenu = e => e.preventDefault();
  return clear;
};
