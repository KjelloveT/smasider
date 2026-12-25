/* Korte omtalar og regelutsnitt som let ein velje variant med auga. */
(function (global, Sudoku) {
  'use strict';

  const { el } = global.Vy;
  const { label, makeLayout } = Sudoku.puzzles;
  const cards = {
    mini4: ['grid2x2', 'moss', 'Fire tal og små boksar. Eit godt fyrste brett for å lære rader, kolonnar og boksar.'],
    mini6: ['layoutGrid', 'sky', 'Seks tal og avlange boksar. Eit lite steg frå 4 × 4 mot klassisk sudoku.'],
    classic: ['grid3x3', 'honey', 'Fyll brettet med tala 1–9. Kvart tal skal stå éin gong i kvar rad, kolonne og boks.'],
    diagonal: ['x', 'heather', 'Dei lange diagonalane får kvar sin talserie. Sjekk diagonalane saman med dei vanlege radene, kolonnane og boksane.'],
    jigsaw: ['shapes', 'moss', 'Ujamne område tek plassen til dei firkanta boksane. Følg dei tjukke kantane for å finne ut kva for ruter som høyrer saman.'],
    killer: ['plusCircle', 'coral', 'Kvart stipla bur har ein sum i hjørnet. Finn ulike tal som til saman gjev summen.'],
    math4: ['plus', 'heather', 'Fire tal skal passe i rader og kolonnar. I kvart bur brukar du rekneteiknet for å treffe talet i hjørnet.'],
    math6: ['scaling', 'sky', 'Reknebur på eit brett med seks tal. Prøv fleire kombinasjonar med pluss, minus, gonging og deling.'],
    math9: ['grid3x3', 'heather', 'Bruk tala 1–9 éin gong i kvar rad og kolonne. Dei tjukke linjene viser reknebura.'],
    thermo: ['trafficLight', 'coral', 'Les tala frå kula og oppover. Kvart tal langs termometeret må vere større enn det førre.'],
    arrow: ['arrowRight', 'honey', 'Tala langs pila skal leggjast saman. Summen står i sirkelen der pila byrjar.'],
    sandwich: ['layers', 'honey', 'Summen på kanten fortel kva tala mellom 1 og 9 blir til saman. Finn først kvar dei to endane kan stå.'],
    knight: ['swap', 'sky', 'Tenk som ein springar i sjakk. To like tal kan ikkje stå eitt L-forma trekk frå kvarandre.'],
    king: ['crown', 'coral', 'Tenk som ein konge i sjakk. To like tal kan ikkje stå i ruter som rører kvarandre på skrå.'],
    kropki: ['circle', 'moss', 'Ein kvit prikk bind saman nabotal. Ved ein svart prikk er det eine talet dobbelt så stort som det andre.'],
    samurai: ['crosshair', 'heather', 'Fem 9 × 9-brett heng saman. Eit tal i ei felles rute hjelper deg vidare på begge bretta.'],
    hexa: ['type', 'honey', 'Seksten symbol på eit større brett. Bruk tala 1–9 og bokstavane A–G i radene, kolonnane og 4 × 4-boksane.']
  };
  const order = Object.keys(cards);

  function preview(id) {
    if (id === 'samurai') {
      const example = Sudoku.guideExamples[id];
      const layout = makeLayout(id);
      const overlap = layout.boxes.find(box => box.cells.includes(132)).cells;
      const drawing = Sudoku.draw.render(example, { emphasis: overlap });
      return drawing;
    }
    const stage = id === 'math6' ? 2 : id === 'mini6' ? 2 : 0;
    const demo = Sudoku.guides.demonstration(id, stage);
    const crop = ['killer', 'math4', 'math6', 'math9', 'thermo', 'arrow', 'knight', 'king', 'kropki', 'hexa'].includes(id);
    return Sudoku.guides.picture(demo, { compact: crop, decorative: true });
  }

  function connect(host, choose) {
    for (const id of order) {
      const [icon, tone, summary] = cards[id];
      const name = label({ variant: id });
      const item = el('li', 'vp-panel vp-panel--plain vp-panel--raised sdk-variant-card');
      item.dataset.tone = tone;
      const header = el('div', 'sdk-variant-card-head');
      const logo = el('span', 'sdk-variant-logo');
      logo.setAttribute('aria-hidden', 'true');
      const mark = el('span');
      mark.dataset.icon = icon;
      mark.dataset.iconSize = '24';
      logo.append(mark);
      const button = el('button', 'sdk-variant-select', name);
      button.type = 'button';
      button.dataset.variant = id;
      button.setAttribute('aria-describedby', 'sdk-variant-desc-' + id);
      button.addEventListener('click', () => choose(id));
      header.append(logo, el('h3', 'vp-heading vp-heading--small'));
      header.lastElementChild.append(button);
      const picture = el('div', 'sdk-variant-preview');
      picture.append(preview(id));
      const description = el('p', '', summary);
      description.id = 'sdk-variant-desc-' + id;
      item.append(header, picture, description);
      host.append(item);
    }
    global.VyrdepilIcons.hydrateIcons(host);
  }

  Sudoku.variantCards = { connect, order };
})(globalThis, globalThis.Sudoku);
