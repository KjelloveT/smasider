// Keep a stroke provisional until release. One call to commit = one undo step.
globalThis.CappyDrag = function (board, enabled, preview, commit, cancel, panViewport = () => null) {
  let stroke;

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
    if (!right && (e.button !== 0 || !enabled())) return;
    const first = Array.prototype.indexOf.call(board.children, e.target);
    if (first < 0) return;
    e.preventDefault();
    board.setPointerCapture(e.pointerId);
    stroke = { id: e.pointerId, first, visited: new Set([first]), n: Math.sqrt(board.children.length),
      bounds: board.getBoundingClientRect(), x: e.clientX, y: e.clientY };
  };
  board.onpointermove = e => {
    if (stroke?.id === e.pointerId) extend(e);
  };
  board.onpointerup = e => {
    if (stroke?.id !== e.pointerId) return;
    extend(e);
    const { visited, first } = stroke;
    stroke = null;
    if (visited) commit(visited, first);
  };
  board.onpointercancel = board.onlostpointercapture = e => {
    if (stroke?.id !== e.pointerId) return;
    stroke = null;
    cancel();
  };
  board.oncontextmenu = e => e.preventDefault();
  return () => { stroke = null; };
};
