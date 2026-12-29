/* Versjon 1. Hald rekkjefølgja og frøa faste for publiserte datoar. */
(function (global) {
  'use strict';
  const wordGroups = [
    ['sola', 'rosa', 'kake', 'fisk', 'land', 'hand'],
    ['fjell', 'flaske', 'skulen', 'utsikt', 'steinar', 'draumar'],
    ['stjerne', 'marknad', 'leikane', 'hending', 'solskin', 'balanse'],
    ['kalender', 'venskap', 'handball', 'steinbru', 'steinane', 'vassglas'],
    ['snøstorm', 'skulegard', 'naturfag', 'bokmerke', 'måneskin', 'skulebok'],
    ['vinterdag', 'fjelltopp', 'jordklode', 'snøklokke', 'fuglesong', 'solstråle'],
    ['morgonmat', 'husnøkkel', 'trestamme', 'kveldssol', 'steinrøys', 'måneskinn']
  ];
  const geography = [
    ['flagg', 'NO.png SE.png DK.svg FI.svg FR.svg DE.png IT.svg GR.png'],
    ['flagg', 'JP.png CA.png BR.png IN.png CN.png EG.png CH.svg CL.svg'],
    ['hovudstad', 'GB DE IT ES PT GR PL NL BE AT'],
    ['omriss', 'IT ES IS AU IN JP BR ZA'],
    ['hovudstad', 'MA GH KE NG NZ VN PH KR TR CL AR PE'],
    ['omriss', 'HR EE LT UA AL IE VN MA NG BD'],
    ['pin', 'GH BW HR EE LT NZ VN MA KE PE']
  ];

  function schedule(date) {
    const day = DagensCalendar.ordinal(date) - DagensCalendar.ordinal(DagensSamling.start);
    const level = DagensSamling.info(date).level;
    return { day, level, random: Vy.rng(71963 + day * 41) };
  }

  function numbers(date) {
    const { level, random } = schedule(date);
    const draw = (low, high) => low + Math.floor(random() * (high - low + 1));
    const a = draw(2, 8), b = draw(3, 9), c = draw(2, 10);
    const d = draw(2, 7), e = draw(3, 8), f = draw(2, 9);
    const reward = draw(10, 30);
    const [tiles, target, first, second] = [
      [[a,b,a+b+c,c,d,f], a+b, `${a}+${b}`, `${a+b+c}-${c}`],
      [[a,b,c,a+b,d,f], a+b+c, `${a}+${b}+${c}`, `${a+b}+${c}`],
      [[a,b,c+b,a+1,c,d], a*b+c+b, `${a}*${b}+${c+b}`, `${a+1}*${b}+${c}`],
      [[a,b,c,c,e,f], (a+b)*c, `(${a}+${b})*${c}`, `${a}*${c}+${b}*${c}`],
      [[a,b,c,c,d,reward], (a+b)*c-d, `(${a}+${b})*${c}-${d}`, `${a}*${c}+${b}*${c}-${d}`],
      [[reward,a,b,c,d*e,e], (reward-a)*b+c+d, `(${reward}-${a})*${b}+${c}+${d*e}/${e}`, `${d*e}/${e}+${c}+${b}*(${reward}-${a})`],
      [[reward,a,b,c,d*f,f], (reward-a)*(b+c)-d, `(${reward}-${a})*(${b}+${c})-${d*f}/${f}`, `(${c}+${b})*(${reward}-${a})-${d*f}/${f}`]
    ][level];
    return { target, tiles: Vy.shuffle(tiles, random), witnesses: [first, second], operators: level < 2 ? '+ −' : level < 5 ? '+ − ×' : '+ − × ÷' };
  }

  function letters(date) {
    const { day, level, random } = schedule(date);
    const group = wordGroups[level];
    const witness = group[Math.floor(day / 7) % group.length];
    const fillers = Vy.shuffle(Array.from('erstauinlmopvåbd'), random);
    const tiles = Vy.shuffle([...witness, ...fillers.slice(0, 9 - witness.length)], random);
    return { tiles, minimum: [4, 5, 6, 7, 8, 8, 9][level], witness };
  }

  function country(date, find, countries) {
    const { day, level, random } = schedule(date);
    const [kind, entries] = geography[level];
    const pool = entries.split(' ');
    const [code, extension] = pool[Math.floor(day / 7) % pool.length].split('.');
    const answer = find(code);
    const eligible = countries.filter(item => item.name && item.iso2 !== code);
    const preferred = level > 1 ? eligible.filter(item => item.region === answer.region) : pool.map(entry => find(entry.split('.')[0])).filter(item => item && item.iso2 !== code);
    const others = Vy.shuffle(eligible.filter(item => !preferred.includes(item)), random);
    const options = Vy.shuffle([answer, ...Vy.shuffle(preferred, random).concat(others).slice(0, 3)], random);
    return { kind, answer, options, flag: extension ? code.toLowerCase() + '.' + extension : null };
  }

  global.DagensOppgaver = { numbers, letters, country };
})(globalThis);
