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

  function png(puzzle) {
    const canvas = el('canvas');
    Sudoku.draw.paint(canvas, puzzle, { unit: 82 });
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        canvas.width = canvas.height = 1;
        if (blob) resolve(blob);
        else reject(new Error('PNG'));
      }, 'image/png');
    });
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
