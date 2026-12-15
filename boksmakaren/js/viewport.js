(function (root) {
  'use strict';

  const minimum = .5;
  const maximum = 8;
  const step = 1.25;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function createBoxViewport(element) {
    const control = id => document.getElementById(id);
    const out = control('zoom-out');
    const fit = control('zoom-fit');
    const into = control('zoom-in');
    const tools = Array.from(document.querySelectorAll('[data-bm-tool]'));
    const cameras = new Map();
    let view = 'sheet';
    let tool = 'select';
    let pan;

    function state() {
      if (!cameras.has(view)) cameras.set(view, { x: .5, y: .5, zoom: 1 });
      return cameras.get(view);
    }

    function updateControls() {
      const camera = state();
      const percent = Math.round(camera.zoom * 100);
      fit.textContent = percent + ' %';
      fit.setAttribute('aria-label', 'Tilpass visinga (' + percent + ' prosent no)');
      fit.disabled = !camera.svg;
      out.disabled = !camera.svg || camera.zoom <= minimum;
      into.disabled = !camera.svg || camera.zoom >= maximum;
    }

    // The SVG contains model units. Zoom changes just the viewBox of the preview.
    function show() {
      const { svg, base, x, y, zoom } = state();
      if (svg) {
        const width = base.width / zoom;
        const height = base.height / zoom;
        const left = base.x + base.width * x - width / 2;
        const top = base.y + base.height * y - height / 2;
        svg.setAttribute('viewBox', [left, top, width, height].join(' '));
      }
      updateControls();
    }

    function stopPan() {
      if (!pan) return;
      const { id } = pan;
      pan = null;
      delete element.dataset.panning;
      if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
    }

    function mount(name, svg) {
      if (!cameras.has(name)) cameras.set(name, { x: .5, y: .5, zoom: 1 });
      const camera = cameras.get(name);
      if (camera.svg !== svg) {
        camera.svg = svg;
        if (svg) {
          const { x, y, width, height } = svg.viewBox.baseVal;
          camera.base = { x, y, width, height };
        }
      }
      if (name === view) show();
    }

    function setView(name) {
      stopPan();
      view = name;
      element.dataset.view = view;
      show();
    }

    function setTool(name) {
      stopPan();
      tool = name;
      element.dataset.tool = tool;
      for (const button of tools) button.setAttribute('aria-pressed', String(button.dataset.bmTool === tool));
    }

    function zoomBy(factor, anchor) {
      const camera = state();
      if (!camera.svg) return;
      const previous = camera.zoom;
      const next = clamp(previous * factor, minimum, maximum);
      if (next === previous) return;

      if (anchor) {
        const matrix = camera.svg.getScreenCTM();
        if (matrix) {
          const point = new DOMPoint(anchor.clientX, anchor.clientY).matrixTransform(matrix.inverse());
          const weight = 1 - previous / next;
          const { base } = camera;
          camera.x = clamp(camera.x + ((point.x - base.x) / base.width - camera.x) * weight, 0, 1);
          camera.y = clamp(camera.y + ((point.y - base.y) / base.height - camera.y) * weight, 0, 1);
        }
      }
      camera.zoom = next;
      show();
    }

    function reset() {
      Object.assign(state(), { x: .5, y: .5, zoom: 1 });
      show();
    }

    function moveBy(dx, dy) {
      const camera = state();
      const matrix = camera.svg?.getScreenCTM();
      if (!matrix) return;
      camera.x = clamp(camera.x - dx / (matrix.a * camera.base.width), 0, 1);
      camera.y = clamp(camera.y - dy / (matrix.d * camera.base.height), 0, 1);
      show();
    }

    out.addEventListener('click', () => zoomBy(1 / step));
    fit.addEventListener('click', reset);
    into.addEventListener('click', () => zoomBy(step));

    element.addEventListener('wheel', event => {
      if (!state().svg || !event.deltaY || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? step : 1 / step, event);
    }, { passive: false });

    element.addEventListener('pointerdown', event => {
      if (!state().svg || pan || (event.button !== 1 && (tool !== 'pan' || event.button !== 0))) return;
      event.preventDefault();
      element.focus({ preventScroll: true });
      pan = { id: event.pointerId, x: event.clientX, y: event.clientY };
      element.dataset.panning = '';
      element.setPointerCapture(event.pointerId);
    });
    element.addEventListener('pointermove', event => {
      if (pan?.id !== event.pointerId) return;
      moveBy(event.clientX - pan.x, event.clientY - pan.y);
      pan.x = event.clientX;
      pan.y = event.clientY;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      element.addEventListener(type, event => {
        if (pan?.id === event.pointerId) stopPan();
      });
    }

    element.addEventListener('keydown', event => {
      if (event.target !== element || !state().svg || event.ctrlKey || event.metaKey || event.altKey) return;
      if (view === 'box' && tool === 'select' && event.key.startsWith('Arrow')) return;
      const distance = event.shiftKey ? 80 : 24;
      const actions = {
        ArrowLeft: () => moveBy(distance, 0), ArrowRight: () => moveBy(-distance, 0),
        ArrowUp: () => moveBy(0, distance), ArrowDown: () => moveBy(0, -distance),
        '+': () => zoomBy(step), '=': () => zoomBy(step), '-': () => zoomBy(1 / step), '0': reset
      };
      if (Object.hasOwn(actions, event.key)) {
        event.preventDefault();
        actions[event.key]();
      }
    });

    return { mount, setView, setTool, get tool() { return tool; }, hasPreview: () => Boolean(state().svg) };
  }

  root.createBoxViewport = createBoxViewport;
})(window);
