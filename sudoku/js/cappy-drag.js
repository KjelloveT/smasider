// Keep a stroke provisional until release. One call to commit = one undo step.
globalThis.CappyDrag = function (board, enabled, preview, commit, cancel, panViewport = () => null, tap = () => null) {
  let stroke;

  function clear() {
    if (stroke?.hold) {
      clearTimeout(stroke.timer);
      board.classList.remove('holding');
    }
    stroke = null;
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
      if (s.visited.size === 2) preview(s.first);
      preview(i);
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
    const shortPress = right || enabled() ? null : tap();
    if (!right && (e.button !== 0 || (!enabled() && !shortPress))) return;
    const first = Array.prototype.indexOf.call(board.children, e.target);
    if (first < 0) return;
    e.preventDefault();
    board.setPointerCapture(e.pointerId);
    stroke = { id: e.pointerId, first, visited: new Set([first]), n: Math.sqrt(board.children.length),
      bounds: board.getBoundingClientRect(), x: e.clientX, y: e.clientY };
    if (shortPress) {
      const s = stroke;
      s.hold = true;
      s.shortPress = shortPress;
      s.timer = setTimeout(() => {
        s.held = true;
        board.classList.add('holding');
        preview(first);
      }, 420);
    }
  };
  board.onpointermove = e => {
    if (stroke?.id !== e.pointerId) return;
    if (stroke.hold && !stroke.held) {
      if (Math.hypot(e.clientX - stroke.x, e.clientY - stroke.y) > 9) clear();
      return;
    }
    extend(e);
  };
  board.onpointerup = e => {
    if (stroke?.id !== e.pointerId) return;
    const { visited, first, shortPress, held, x, y } = stroke;
    if (shortPress && !held) {
      clear();
      if (Math.hypot(e.clientX - x, e.clientY - y) <= 9) shortPress(first);
      return;
    }
    extend(e);
    clear();
    if (visited) commit(visited, first, held);
  };
  board.onpointercancel = board.onlostpointercapture = e => {
    if (stroke?.id !== e.pointerId) return;
    clear();
    cancel();
  };
  board.oncontextmenu = e => e.preventDefault();
  return clear;
};
