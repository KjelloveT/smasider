(function () {
  'use strict';
  const levels = ['I fjøra','På grunna','Ut frå land','På ope hav','Under bølgjene','På djupt vatn','I djuphavet'];
  const signs = ['+','−','×','÷'];
  const number = n => String(n / 10).replace('.', ',').replace('-', '−');
  const roll = max => 1 + Math.floor(Math.random() * max);

  // Store all answers in tenths, including decimal distractors.
  function make(level, op, example = false, stage = 4) {
    const pick = n => example ? Math.ceil(n * .7) : roll(n);
    // Widen the range as the player masters a route, keeping the selected ceiling.
    const range = max => Math.ceil(max * (.6 + stage * .1));
    const limit = range([10,20,50,100,500,100,200][level]);
    const factor = range([2,3,5,10,12,15,20][level]);
    const scale = level === 6 ? 1 : 10;
    let a, b, result;
    if (op < 2) {
      b = pick(limit - 1);
      a = op ? b + pick(limit - b) : pick(limit - b);
      if (level === 5) a = pick(limit) - Math.floor(limit/2);
      result = op ? a - b : a + b;
    } else {
      b = level === 0 ? 2 : pick(factor - 1) + 1;
      const base = pick(range([5,10,10,10,12,30,60][level]));
      a = op === 2 ? base : base * b;
      result = op === 2 ? a * b : base;
    }
    const key = result * scale;
    const step = (op === 2 ? b : 1) * scale;
    const offsets = [step,-step,scale,-scale,2*step,-2*step,10*scale,-10*scale];
    const wrong = [...new Set(offsets.map(n => key+n))].filter(n => level === 5 || n >= 0);
    const choices = Vy.shuffle([key,...wrong.slice(0,2)]).map(number);
    const first = number(a * scale);
    const second = op < 2 ? number(b * scale) : String(b);
    const text = first + ' ' + signs[op] + ' ' + second;
    let hint;
    if (op === 3) hint = 'Kva tal gonga med ' + b + ' gjev ' + first + '?';
    else if (op === 2) hint = 'Prøv ' + first + ' × ' + (b-1) + ' + ' + first;
    else {
      const split = Math.floor(b / 2);
      hint = b === 1 ? (op ? 'Trekk frå '+second+'.' : 'Legg til '+second+'.')
        : 'Prøv ' + first + ' ' + signs[op] + ' ' + number(split*scale) + ' ' + signs[op] + ' ' + number((b-split)*scale);
    }
    return {text, choices, answer:number(key), hint};
  }
  window.KludreMath = {levels, make};
})();
