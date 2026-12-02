(function (global) {
  'use strict';

  const plans = [
    ['tidvis', 'ordaklok', 'duldord', 'kims', 'talsmia', 'frodebrett'],
    ['vidfaren', 'ordsmia', 'sudoku', 'tidvis', 'frodebrett', 'ordaklok'],
    ['ordaklok', 'talsmia', 'vidfaren', 'kims', 'frodebrett', 'duldord'],
    ['tidvis', 'ordsmia', 'vidfaren', 'duldord', 'frodebrett', 'kims'],
    ['frodebrett', 'ordaklok', 'sudoku', 'vidfaren', 'tidvis', 'ordsmia'],
    ['kims', 'talsmia', 'tidvis', 'ordsmia', 'vidfaren', 'frodebrett'],
    ['vidfaren', 'duldord', 'ordaklok', 'kims', 'frodebrett', 'talsmia']
  ];
  const symbols = [
    ['🍎', 'eple'], ['🌻', 'solsikke'], ['🦉', 'ugle'], ['⚓', 'anker'],
    ['🍋', 'sitron'], ['🍄', 'sopp'], ['🐢', 'skjelpadde'], ['🪁', 'drake'],
    ['🍇', 'druer'], ['🦋', 'sommarfugl'], ['🐬', 'delfin'], ['🚲', 'sykkel'],
    ['🎈', 'ballong'], ['🎺', 'trompet'], ['🐌', 'snigel'], ['☂️', 'paraply'],
    ['🎒', 'ryggsekk'], ['🏀', 'basketball'], ['🪴', 'potteplante'], ['🎲', 'terning'],
    ['🥕', 'gulrot'], ['🎸', 'gitar'], ['🦊', 'rev'], ['🧲', 'magnet'],
    ['🍉', 'vassmelon'], ['🕯️', 'ljos'], ['🧤', 'hanske'], ['🐘', 'elefant'],
    ['🚀', 'rakett'], ['🦔', 'piggsvin'], ['🔑', 'nykel'], ['🧩', 'puslebrikke']
  ];

  const pick = (items, index) => items[((index % items.length) + items.length) % items.length];

  function clock(day, random) {
    const times = TidvisTime.levelMinutes(2);
    const time = { h: pick([9, 2, 6, 11, 4, 7, 1, 10, 5, 12, 8, 3], day), m: pick(times, day + Math.floor(day / 12)) };
    TidvisTime.setRng(random);
    try {
      const options = Vy.shuffle([time, ...TidvisTime.distractorTimes(time, 2, 3)], random).map(TidvisTime.toDigital);
      return { time, options, answer: TidvisTime.toDigital(time) };
    } finally {
      TidvisTime.resetRng();
    }
  }

  function numbers(day, random) {
    const choices = Vy.shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], random);
    const [a, b, c, d] = choices;
    const addend = c === a * b ? d : c;
    const [largest, middle, smallest] = [a, b, c].sort((left, right) => right - left);
    const templates = [
      { form: ['(', null, '+', null, ')', '×', null], used: [a, b, c], target: (a + b) * c },
      { form: [null, '×', null, '−', null], used: [largest, middle, smallest], target: largest * middle - smallest },
      { form: ['(', null, '−', null, ')', '×', null], used: [Math.max(a, b), Math.min(a, b), c], target: Math.abs(a - b) * c },
      { form: [null, '÷', null, '+', null], used: [a * b, a, addend], target: b + addend },
      { form: [null, '+', null, '×', null], used: [a, b, c], target: a + b * c }
    ];
    const task = pick(templates, day);
    const decoys = choices.filter(number => !task.used.includes(number)).slice(0, 2);
    return { form: task.form, target: task.target, tiles: Vy.shuffle([...task.used, ...decoys], random), used: task.used };
  }

  function memory(random) {
    const selected = Vy.shuffle(symbols, random).slice(0, 12);
    const board = selected.slice(0, 9);
    const hidden = Vy.shuffle(board.map((_, index) => index), random).slice(0, 3).sort((a, b) => a - b);
    const tiles = Vy.shuffle([...hidden.map(index => board[index]), ...selected.slice(9)], random);
    return { board, hidden, tiles };
  }

  function schedule(date, bank, news = {}) {
    const day = DagensCalendar.ordinal(date) - DagensCalendar.ordinal('2026-11-30');
    return pick(plans, day + Math.floor(day / 7)).map((kind, index) => {
      const random = Vy.rng(day * 6337 + index * 97 + 11591);
      let data;
      switch (kind) {
        case 'tidvis': data = clock(day, random); break;
        case 'kims': data = memory(random); break;
        case 'talsmia': data = numbers(day, random); break;
        case 'duldord': data = pick(bank.duldord, day); break;
        case 'sudoku': data = pick(bank.sudoku, day + Math.floor(day / 7)); break;
        case 'ordaklok': {
          const [prompt, answer] = pick(bank.english, day);
          data = { prompt, answer };
          break;
        }
        case 'ordsmia': {
          const answer = pick(bank.anagrams, day);
          let letters = Vy.shuffle([...answer], random);
          if (letters.join('') === answer) letters = [...answer].reverse();
          data = { letters, answer };
          break;
        }
        case 'vidfaren': {
          const flag = pick(bank.flags, day);
          const other = Vy.shuffle(bank.flags.filter(item => item.name !== flag.name), random).slice(0, 3);
          data = { ...flag, answer: flag.name, options: Vy.shuffle([flag, ...other], random).map(item => item.name) };
          break;
        }
        case 'frodebrett': {
          const question = news?.[date] || pick(bank.quiz, day);
          data = { ...question, options: Vy.shuffle(question.options, random) };
          break;
        }
      }
      return { ...data, kind };
    });
  }

  global.DagensSchedule = { schedule };
})(globalThis);
