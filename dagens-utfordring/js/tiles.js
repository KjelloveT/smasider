(function (global) {
  'use strict';

  function controls(bank, slots, tray, initial, onChange) {
    let values = initial.slice();
    let picked = -1;
    let dragged = -1;
    const buttons = bank.map(([symbol, name], index) => {
      const button = Vy.el('button', 'vp-button du-tile', symbol);
      button.type = 'button';
      button.draggable = true;
      button.setAttribute('aria-label', name);
      button.addEventListener('click', () => {
        picked = picked === index ? -1 : index;
        paint();
      });
      drag(button, () => index);
      tray.append(button);
      return button;
    });

    function drag(button, index) {
      button.addEventListener('dragstart', event => {
        dragged = index();
        if (dragged < 0) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.setData('text/plain', String(dragged));
        event.dataTransfer.effectAllowed = 'move';
      });
      button.addEventListener('dragend', () => { dragged = -1; });
    }

    function place(index, tile) {
      const next = values.map(value => value === tile ? -1 : value);
      next[index] = tile;
      picked = -1;
      update(next);
    }

    function update(next) {
      values = next;
      paint();
      onChange(next.slice());
    }

    function paint() {
      buttons.forEach((button, index) => {
        button.hidden = values.includes(index);
        button.setAttribute('aria-pressed', picked === index);
      });
      slots.forEach((button, index) => {
        const tile = bank[values[index]];
        button.textContent = tile?.[0] ?? '·';
        button.setAttribute('aria-label', button.dataset.slot + ', ' + (tile?.[1] ?? 'tom'));
        button.draggable = !!tile;
      });
    }

    slots.forEach((button, index) => {
      button.addEventListener('click', () => {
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
      drag(button, () => values[index]);
    });
    paint();
  }

  function slot(name) {
    const button = Vy.el('button', 'vp-button vp-button--tool du-tile du-slot');
    button.type = 'button';
    button.dataset.slot = name;
    return button;
  }

  global.DagensTiles = { controls, slot };
})(globalThis);
