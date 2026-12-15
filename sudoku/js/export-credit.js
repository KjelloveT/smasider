/* Botntekst for både bilete og arbeidshefte. */
(function (global, Sudoku) {
  'use strict';

  const { el } = global.Vy;
  const caption = 'Laga på Vyrdepil';
  const mascot = new Image(384, 368);
  mascot.alt = '';
  mascot.src = new URL('../../_resources/vyrdepil-design/vyrde.png', document.currentScript.src).href;
  const mascotReady = mascot.decode().catch(() => {});

  function pageFooter(number) {
    const footer = el('footer', 'sdk-sheet-footer');
    const credit = el('span', 'sdk-sheet-credit');
    credit.append(mascot.cloneNode(), el('span', '', caption));
    footer.append(credit, el('span', 'sdk-page-number', String(number)));
    return footer;
  }

  function heightFor(width) {
    return Math.round(width * 0.063);
  }

  async function draw(context, top) {
    await mascotReady;
    const { width, height } = context.canvas;
    const strip = height - top;
    const middle = top + strip / 2;
    const hasMascot = mascot.naturalWidth > 0;
    const iconHeight = Math.round(strip * 0.61);
    const iconWidth = hasMascot ? Math.round(iconHeight * mascot.naturalWidth / mascot.naturalHeight) : 0;
    const gap = hasMascot ? Math.round(width * 0.009) : 0;

    context.fillStyle = '#fff';
    context.fillRect(0, top, width, strip);
    context.font = '600 ' + Math.round(width * 0.02) + 'px system-ui, sans-serif';
    context.textBaseline = 'middle';
    const left = (width - iconWidth - gap - context.measureText(caption).width) / 2;
    if (hasMascot) {
      context.imageSmoothingQuality = 'high';
      context.drawImage(mascot, left, middle - iconHeight / 2, iconWidth, iconHeight);
    }
    context.fillStyle = '#000';
    context.fillText(caption, left + iconWidth + gap, middle);
  }

  Sudoku.exportCredit = { pageFooter, heightFor, draw };
})(globalThis, globalThis.Sudoku);
