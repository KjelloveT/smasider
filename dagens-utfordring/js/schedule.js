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

  const v2Start = '2026-12-07';
  const v3Start = '2026-12-29';
  const moreSymbols = [
    ['🐧', 'pingvin'], ['👑', 'krone'], ['🍍', 'ananas'], ['🎻', 'fiolin'],
    ['🛶', 'kano'], ['🦀', 'krabbe'], ['🍕', 'pizza'], ['⏰', 'vekkjarklokke'],
    ['🐙', 'blekksprut'], ['🌵', 'kaktus'], ['🥨', 'kringle'], ['🔔', 'bjølle'],
    ['🦒', 'sjiraff'], ['🍒', 'kirsebær'], ['🥾', 'støvel'], ['🧁', 'muffins']
  ];

  function bankFor(date, original, extra) {
    if (date < v2Start) return original;
    if (extra?.version !== 2) throw Error('Oppgåvebank versjon 2 manglar.');
    const bank = { ...original, version: 2 };
    for (const key of ['duldord', 'anagrams', 'sudoku', 'flags', 'english', 'quiz']) {
      bank[key] = original[key].concat(extra[key]);
    }
    return bank;
  }

  const pick = (items, index) => items[((index % items.length) + items.length) % items.length];
  const questionCount = 4;

  function analogChoices(time, distractors) {
    const choices = [time];
    function add(candidate) {
      const samePosition = other => other.h % 12 === candidate.h % 12 && other.m === candidate.m;
      if (!choices.some(samePosition)) choices.push(candidate);
    }
    for (const candidate of distractors) {
      add(candidate);
      if (choices.length === 4) return choices;
    }
    for (let offset = 5; choices.length < 4; offset += 5) {
      add({ h: time.h, m: (time.m + offset) % 60 });
    }
    return choices;
  }

  function clock(day, random, expanded, level = 2) {
    const times = TidvisTime.levelMinutes(level) || Array.from({ length: 60 }, (_, minute) => minute);
    const time = { h: pick([9, 2, 6, 11, 4, 7, 1, 10, 5, 12, 8, 3], day), m: expanded ? pick(times, Math.floor(random() * times.length)) : pick(times, day + Math.floor(day / 12)) };
    TidvisTime.setRng(random);
    try {
      const distractors = TidvisTime.distractorTimes(time, level, 3);
      const choices = expanded ? analogChoices(time, distractors) : [time, ...distractors];
      const options = Vy.shuffle(choices, random).map(TidvisTime.toDigital);
      return { time, options, answer: TidvisTime.toDigital(time) };
    } finally {
      TidvisTime.resetRng();
    }
  }

  function flagQuestion(flags, flag, random) {
    const other = Vy.shuffle(flags.filter(item => item.name !== flag.name), random).slice(0, 3);
    return { ...flag, answer: flag.name, options: Vy.shuffle([flag, ...other], random).map(item => item.name) };
  }

  function quizQuestions(day, pool, newsQuestion, random) {
    const reserve = pool.filter(question => question.question !== newsQuestion?.question);
    const questions = newsQuestion ? [newsQuestion] : [];
    const missing = questionCount - questions.length;
    for (let index = 0; index < missing; index++) questions.push(pick(reserve, day * 7 + index));
    return questions.map(question => ({ ...question, options: Vy.shuffle(question.options, random) }));
  }

  function scrambledWord(answer, random) {
    let letters = Vy.shuffle([...answer], random);
    if (letters.join('') === answer) letters = letters.slice(1).concat(letters[0]);
    return { answer, letters };
  }

  function numbers(day, random, expanded) {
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
    if (expanded) {
      templates.push(
        { form: [null, '+', null, '+', null], used: [a, b, c], target: a + b + c },
        { form: [null, '+', null, '−', null], used: [largest, middle, smallest], target: largest + middle - smallest }
      );
    }
    const task = pick(templates, day);
    const decoys = choices.filter(number => !task.used.includes(number)).slice(0, 2);
    return { form: task.form, target: task.target, tiles: Vy.shuffle([...task.used, ...decoys], random), used: task.used };
  }

  function memory(random, expanded, blanks = 3) {
    const selected = Vy.shuffle(expanded ? symbols.concat(moreSymbols) : symbols, random).slice(0, 12);
    const board = selected.slice(0, 9);
    const hidden = Vy.shuffle(board.map((_, index) => index), random).slice(0, blanks).sort((a, b) => a - b);
    const tiles = Vy.shuffle([...hidden.map(index => board[index]), ...selected.slice(9)], random);
    return { board, hidden, tiles };
  }

  function schedule(date, original, news = {}, extra) {
    const bank = bankFor(date, original, extra);
    const expanded = bank.version === 2;
    const day = DagensCalendar.ordinal(date) - DagensCalendar.ordinal('2026-11-30');
    const weekday = date < v3Start ? null : DagensSamling.info(date).level;
    const count = weekday === null ? questionCount : [2, 3, 3, 4, 4, 5, 5][weekday];
    return pick(plans, day + Math.floor(day / 7)).map((kind, index) => {
      const random = Vy.rng(day * 6337 + index * 97 + 11591);
      let data;
      switch (kind) {
        case 'tidvis': {
          const questions = Array.from({ length: count }, (_, i) => clock(day * questionCount + i, random, expanded, weekday === null ? 2 : weekday < 2 ? 1 : weekday < 5 ? 2 : 3));
          data = { questions };
          break;
        }
        case 'kims': data = memory(random, expanded, weekday === null ? 3 : [2, 2, 3, 3, 4, 4, 5][weekday]); break;
        case 'talsmia': data = numbers(day, random, weekday === null ? expanded : weekday < 3); break;
        case 'duldord': data = pick(bank.duldord, day); break;
        case 'sudoku': data = pick(bank.sudoku, expanded ? day : day + Math.floor(day / 7)); break;
        case 'ordaklok': {
          const [prompt, answer] = pick(bank.english, day);
          data = { prompt, answer };
          break;
        }
        case 'ordsmia': {
          const short = pick(bank.anagrams.filter(word => word.length === 5), day);
          const long = pick(bank.anagrams.filter(word => word.length === 7), day * 3 + 1);
          const questions = [short, long].map(answer => scrambledWord(answer, random));
          data = { questions };
          break;
        }
        case 'vidfaren': {
          const questions = Array.from({ length: count }, (_, i) =>
            flagQuestion(bank.flags, pick(bank.flags, day * 7 + i), random));
          data = { questions };
          break;
        }
        case 'frodebrett': {
          data = { questions: quizQuestions(day, bank.quiz, weekday === null ? news?.[date] : undefined, random) };
          break;
        }
      }
      return { ...data, kind };
    });
  }

  global.DagensSchedule = { schedule, bankFor, v2Start, v3Start };
})(globalThis);
