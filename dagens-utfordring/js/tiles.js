(function (global) {
  'use strict';

  let handledTouch;

  function markTouchHandled(event) {
    handledTouch = { x: event.clientX, y: event.clientY, time: performance.now() };
  }

  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || !event.sourceCapabilities?.firesTouchEvents) handledTouch = null;
  }, true);

  // A touch click can outlive the control that handled pointerup and hit the next screen.
  document.addEventListener('click', event => {
    if (!handledTouch || event.detail === 0 || performance.now() - handledTouch.time > 600) return;
    if (Math.hypot(event.clientX - handledTouch.x, event.clientY - handledTouch.y) > 12) return;
    handledTouch = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  function bindTap(button, activate) {
    let touch;
    button.addEventListener('pointerdown', event => {
      touch = null;
      if (event.pointerType === 'mouse' || !event.isPrimary) return;
      touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    button.addEventListener('pointercancel', event => { if (touch?.id === event.pointerId) touch = null; });
    button.addEventListener('pointerup', event => {
      if (touch?.id !== event.pointerId) return;
      const { x, y } = touch;
      touch = null;
      if (button.disabled || Math.hypot(event.clientX - x, event.clientY - y) >= 8) return;
      if (!button.contains(document.elementFromPoint(event.clientX, event.clientY))) return;
      markTouchHandled(event);
      activate();
    });
    button.addEventListener('click', activate);
  }

  function controls(bank, slots, tray, initial, onChange, classify) {
    let values = initial.slice();
    let picked = -1;
    let dragged = -1;
    let touch = null;
    const buttons = bank.map(([symbol, name], index) => {
      const button = Vy.el('button', 'vp-button du-tile', symbol);
      button.type = 'button';
      button.draggable = true;
      button.setAttribute('aria-label', name);
      bind(button, () => index, () => {
        picked = picked === index ? -1 : index;
        paint();
      });
      tray.append(button);
      return button;
    });

    function bind(button, index, activate) {
      button.addEventListener('click', activate);
      button.addEventListener('dragstart', event => {
        if (touch) {
          event.preventDefault();
          return;
        }
        dragged = index();
        if (dragged < 0) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.setData('text/plain', String(dragged));
        event.dataTransfer.effectAllowed = 'move';
      });
      button.addEventListener('dragend', () => { dragged = -1; });
      touchDrag(button, index, activate);
    }

    function hit(x, y) {
      const target = document.elementFromPoint(x, y)?.closest('.du-slot');
      return slots.indexOf(target);
    }

    function touchDrag(button, index, activate) {
      button.addEventListener('pointerdown', event => {
        if (touch || event.pointerType === 'mouse' || !event.isPrimary) return;
        touch = { id: event.pointerId, tile: index(), x: event.clientX, y: event.clientY, target: -1, ghost: null, moved: false };
        button.setPointerCapture(event.pointerId);
      });
      button.addEventListener('pointermove', event => {
        if (touch?.id !== event.pointerId) return;
        if (!touch.moved) touch.moved = Math.hypot(event.clientX - touch.x, event.clientY - touch.y) >= 8;
        if (!touch.moved || touch.tile < 0) return;
        if (!touch.ghost) {
          touch.ghost = Vy.el('span', 'vp-button du-tile du-touch-ghost', bank[touch.tile][0]);
          touch.ghost.setAttribute('aria-hidden', 'true');
          tray.append(touch.ghost);
        }
        touch.ghost.style.left = event.clientX + 'px';
        touch.ghost.style.top = event.clientY + 'px';
        const target = hit(event.clientX, event.clientY);
        if (touch.target === target) return;
        slots[touch.target]?.removeAttribute('data-drop-target');
        slots[target]?.setAttribute('data-drop-target', '');
        touch.target = target;
      });

      function finishTouch(event) {
        if (touch?.id !== event.pointerId) return;
        const { tile, ghost, target, moved } = touch;
        touch = null;
        ghost?.remove();
        slots[target]?.removeAttribute('data-drop-target');
        if (event.type !== 'pointerup') return;
        markTouchHandled(event);
        if (!moved) activate();
        else if (ghost) {
          const destination = hit(event.clientX, event.clientY);
          if (destination >= 0) place(destination, tile);
        }
      }
      button.addEventListener('pointerup', finishTouch);
      button.addEventListener('pointercancel', finishTouch);
      button.addEventListener('lostpointercapture', finishTouch);
    }

    function place(index, tile) {
      picked = -1;
      if (values[index] === tile) {
        paint();
        return;
      }
      const next = values.map(value => value === tile ? -1 : value);
      next[index] = tile;
      values = next;
      paint();
      onChange(next.slice(), index);
    }

    function paint() {
      buttons.forEach((button, index) => {
        button.hidden = values.includes(index);
        button.setAttribute('aria-pressed', picked === index);
      });
      slots.forEach((button, index) => {
        const tile = bank[values[index]];
        const mark = classify?.(values[index], index);
        const status = { correct: ', rett plassert', wrong: ', galen plassering' }[mark] ?? '';
        button.textContent = tile?.[0] ?? '·';
        button.dataset.mark = mark ?? '';
        button.setAttribute('aria-label', button.dataset.slot + ', ' + (tile?.[1] ?? 'tom') + status);
        button.draggable = !!tile;
      });
    }

    slots.forEach((button, index) => {
      bind(button, () => values[index], () => {
        if (picked >= 0) place(index, picked);
        else if (values[index] >= 0) place(index, -1);
      });
      button.addEventListener('dragover', event => {
        if (dragged >= 0) event.preventDefault();
      });
      button.addEventListener('drop', event => {
        if (dragged < 0) return;
        event.preventDefault();
        place(index, dragged);
        dragged = -1;
      });
    });
    paint();
  }

  function slot(name) {
    const button = Vy.el('button', 'vp-button vp-button--tool du-tile du-slot');
    button.type = 'button';
    button.dataset.slot = name;
    return button;
  }

  global.DagensTiles = { bindTap, controls, slot };
})(globalThis);
