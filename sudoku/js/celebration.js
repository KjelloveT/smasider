/* Synleg svar frå Vyrde med dekor som respekterer redusert rørsle. */
(function (global, Sudoku) {
  'use strict';
  const { el } = global.Vy;

  function make(message, animate = true) {
    const box = el('div', 'vp-notice vp-notice--success sdk-celebration');
    const wyrde = el('img');
    wyrde.src = '../_resources/vyrdepil-design/vyrde.png';
    wyrde.alt = '';
    wyrde.width = 70;
    wyrde.height = 67;
    const copy = el('div', 'sdk-celebration-copy');
    copy.append(el('span', 'sdk-celebration-name', 'Vyrde seier'), el('strong', '', message));
    box.append(wyrde, copy);
    if (animate && !global.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const bits = el('span', 'sdk-confetti');
      bits.setAttribute('aria-hidden', 'true');
      for (let index = 0; index < 16; index++) {
        const bit = el('i');
        bit.style.setProperty('--x', ((index * 37 + 5) % 100) + '%');
        bit.style.setProperty('--turn', (160 + index * 23) + 'deg');
        bit.style.setProperty('--delay', (index % 4) * 58 + 'ms');
        bits.append(bit);
      }
      box.append(bits);
      global.setTimeout(() => bits.remove(), 1300);
    }
    return box;
  }

  Sudoku.celebration = { make };
})(globalThis, globalThis.Sudoku);
