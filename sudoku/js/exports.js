/* Bilete og arkiv. PNG-filer har allereie eiga komprimering. */
(function (global, Sudoku) {
  'use strict';

  const { levels, variants } = Sudoku.puzzles;
  const { el, slug } = global.Vy;

  function filename(puzzle, index) {
    const { name, size, id } = variants[puzzle.variant];
    const prefix = index === undefined ? '' : String(index).padStart(2, '0') + '-';
    const boardSize = id === 'samurai' ? '5x9x9' : size + 'x' + size;
    return prefix + slug(name) + '-' + boardSize + '-' + slug(levels[puzzle.level]) + '.png';
  }

  async function png(puzzle) {
    const drawing = Sudoku.draw.render(puzzle, { forPrint: true });
    const side = Math.max(1440, Math.round(Sudoku.draw.frame(puzzle).extent * 110));
    drawing.setAttribute('width', side);
    drawing.setAttribute('height', side);
    const svg = new XMLSerializer().serializeToString(drawing);
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const canvas = el('canvas');
    canvas.width = canvas.height = side;
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = url;
      });
      canvas.getContext('2d').drawImage(image, 0, 0, side, side);
      return await new Promise((resolve, reject) => {
        canvas.toBlob(blob => { if (blob) resolve(blob); else reject(new Error('PNG')); }, 'image/png');
      });
    } finally {
      URL.revokeObjectURL(url);
      canvas.width = canvas.height = 1;
    }
  }

  async function zip(entries, progress) {
    const archive = new global.JSZip();
    for (const { puzzle, number } of entries) {
      const image = await png(puzzle);
      archive.file(filename(puzzle, number), await image.arrayBuffer());
      progress();
    }
    return archive.generateAsync({ type: 'blob', compression: 'STORE' });
  }

  Sudoku.exports = { filename, png, zip };
})(globalThis, globalThis.Sudoku);
