/* Bilete og arkiv. PNG-filer har allereie eiga komprimering. */
(function (global, Sudoku) {
  'use strict';

  const { levels, variants } = Sudoku.puzzles;
  const { el, slug } = global.Vy;

  function filename(puzzle, index) {
    const prefix = index === undefined ? '' : String(index).padStart(2, '0') + '-';
    if (puzzle.code) return prefix + 'cappydoku-' + puzzle.code + '.png';
    const { name, size, id } = variants[puzzle.variant];
    const boardSize = id === 'samurai' ? '5x9x9' : size + 'x' + size;
    const mode = puzzle.hideOperation ? '-skjult-rekneart' : '';
    return prefix + slug(name) + '-' + boardSize + '-' + slug(levels[puzzle.level]) + mode + '.png';
  }

  async function drawingPng(drawing) {
    const svg = new XMLSerializer().serializeToString(drawing);
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const canvas = el('canvas');
    const width = Number(drawing.getAttribute('width'));
    const height = Number(drawing.getAttribute('height'));
    canvas.width = width;
    canvas.height = height + Sudoku.exportCredit.heightFor(width);
    try {
      const image = new Image();
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = url;
      });
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, width, height);
      await Sudoku.exportCredit.draw(context, height);
      return await new Promise((resolve, reject) => {
        canvas.toBlob(blob => { if (blob) resolve(blob); else reject(new Error('PNG')); }, 'image/png');
      });
    } finally {
      URL.revokeObjectURL(url);
      canvas.width = canvas.height = 1;
    }
  }

  function png(puzzle, { solved = false } = {}) {
    if (puzzle.code) return drawingPng(Sudoku.cappy.render(puzzle, solved, true));
    const drawing = Sudoku.draw.render(puzzle, { values: solved ? puzzle.solution : puzzle.givens,
      showSolution: solved, forPrint: true });
    const side = Math.max(1440, Math.round(Sudoku.draw.frame(puzzle).extent * 110));
    drawing.setAttribute('width', side);
    drawing.setAttribute('height', side);
    return drawingPng(drawing);
  }

  function zipImages(entries, rules, answerKey) {
    const images = entries.map(({ puzzle, number }) => [filename(puzzle, number), () => png(puzzle)]);
    const instructions = Sudoku.print.instructionsFor(entries, rules);
    const guides = [instructions.basics, ...instructions.byFamily.values()].filter(Boolean);
    guides.forEach((guide, index) => {
      const name = 'reglar/' + String(index + 1).padStart(2, '0') + '-' + guide.basename + '.png';
      images.push([name, () => drawingPng(Sudoku.ruleImage.render(guide))]);
    });
    if (answerKey) {
      for (const { puzzle, number } of entries) {
        const name = 'fasit/' + filename(puzzle, number).replace(/\.png$/, '-fasit.png');
        images.push([name, () => png(puzzle, { solved: true })]);
      }
    }
    return images;
  }

  async function zip(entries, { rules = new Set(), answerKey = false, progress = () => {} } = {}) {
    const archive = new global.JSZip();
    const images = zipImages(entries, rules, answerKey);
    for (const [index, [name, makeImage]] of images.entries()) {
      const image = await makeImage();
      archive.file(name, await image.arrayBuffer(), { createFolders: false });
      progress(index + 1, images.length);
    }
    return archive.generateAsync({ type: 'blob', compression: 'STORE' });
  }

  Sudoku.exports = { filename, png, zip, zipImages };
})(globalThis, globalThis.Sudoku);
