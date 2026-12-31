globalThis.CappyGuide = (() => {
  const variants = {
    classic: ['Éin kapybara i kvar rad, kolonne og kvart farga område.', '001011222', [0]],
    duo: ['To kapybaraar i kvar rad, kolonne og kvart farga område.', '0000111122223333', [0, 3]],
    trio: ['Tre kapybaraar i kvar rad, kolonne og kvart farga område.', '0000011111222223333344444', [0, 2, 4]],
    small: ['To i kvar rad og kolonne, men berre éin i kvart av dei 20 farga områda.', '0011001122332233', [0, 3]],
    compass: ['To i kvar rad, kolonne og kvart område. Pilene peikar på alle dei næraste dyra rett opp, ned eller til sida. Pilrutene skal vere tomme.',
      '000111000111222333222333444555444555', [2, 16, 32]]
  };
  const arrows = code => Array.from(code, d => '↑→↓←'[d]).join('');
  const directions = code => Array.from(code, d => ['opp', 'høgre', 'ned', 'venstre'][d]).join(' og ');

  function draw(mode, tile) {
    const [rule, map, caps] = variants[mode];
    const compass = mode === 'compass';
    document.getElementById('rule').textContent = rule + ' Ingen naboar, heller ikkje på skrå.';
    const mini = document.getElementById('sample');
    mini.style.setProperty('--n', Math.sqrt(map.length));
    mini.replaceChildren(...Array.from(map, (_, i) => {
      const cell = tile(map, Math.sqrt(map.length), i, 'span');
      if (caps.includes(i)) cell.classList.add('cap');
      if (compass && i === 14) cell.classList.add('sample-arrow');
      return cell;
    }));
    const examples = document.getElementById('examples');
    examples.replaceChildren();
    const q = mode === 'trio' ? 3 : mode === 'classic' ? 1 : 2;
    const count = ['Ingen', 'Éin', 'To', 'Tre'];
    const size = q === 3 ? 5 : 3;
    const row = Array.from({ length: size * size }, (_, i) => Math.floor(i / size)).join('');
    const col = Array.from({ length: size * size }, (_, i) => i % size).join('');
    function add(pattern, animals, crosses, text, arrow) {
      const mini = Vy.el('div', 'mini');
      const width = Math.sqrt(pattern.length);
      mini.style.setProperty('--n', width);
      mini.setAttribute('aria-hidden', 'true');
      Array.from(pattern, (_, i) => {
        const cell = tile(pattern, width, i, 'span');
        if (animals.includes(i)) cell.classList.add('cap');
        else if (crosses.includes(i)) cell.textContent = '×';
        if (arrow && i === 14) cell.classList.add('sample-arrow');
        mini.append(cell);
      });
      const line = Vy.el('div', 'rule');
      line.append(mini, text);
      examples.append(line);
    }
    if (compass) add(map, caps, [], 'To ruter opp og to til høgre ligg det dyr. Begge får pil. Dyret tre ruter ned er lenger unna og får inga pil.', true);
    add(compass ? '0000111122223333' : mode === 'small' ? '001011222' : map, compass ? [0, 3] : caps.slice(0, mode === 'small' ? 1 : q), [],
      count[mode === 'small' ? 1 : q] + ' i kvart område. Sjå etter same bokstav og tjukk kant.');
    const spots = Array.from({ length: q }, (_, i) => 2 * i);
    add(col, spots, [], count[q] + ' i kvar rad, frå venstre til høgre.');
    add(row, spots.map(i => i * size), [], count[q] + ' i kvar kolonne, ovanfrå og ned.');
    add('001011222', [4], [0, 1, 2, 3, 5, 6, 7, 8], 'Ingen naboar. Alle åtte rutene rundt dyret er sperra.');
  }
  return { draw, arrows, directions };
})();
