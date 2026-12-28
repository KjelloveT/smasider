// SPDX-License-Identifier: GPL-3.0-only
import { Board } from './board.mjs';
import { Exercise } from './exercises.mjs';
import { nameMove, uci } from './game.mjs';
import { element } from './ui.mjs';

export async function printChapters(chapters, title = 'Sjakkstien · tavleoppdrag') {
  const sheet = element('section', '', 'print-material');
  sheet.append(element('h1', title));
  const tasks = element('div', '', 'print-tasks');
  const answer = element('section', '', 'print-answer');
  answer.append(element('h2', 'Fasit for læraren'));
  for (const lesson of chapters) {
    const exercise = new Exercise(lesson);
    const task = element('article', '', 'print-task');
    const grid = element('div', '', 'print-grid');
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', lesson.title);
    const board = new Board(grid, () => {}, () => {}, () => {});
    board.render({ game: exercise.game, diagram: exercise.diagram, flipped: false, coordinates: true });
    task.append(element('h2', lesson.title), element('p', exercise.prompt), grid,
      element('p', 'Trekket mitt: ___________________'), element('p', 'Eg valde det fordi: ___________________'));
    tasks.append(task);
    const answers = exercise.answers();
    const targets = lesson.squares?.join(', ') || exercise.game.legal
      .filter(move => answers.includes(uci(move))).map(nameMove).join(', ');
    answer.append(element('h3', lesson.title), element('p', targets + '. ' + lesson.reason));
  }
  sheet.append(tasks, answer);
  document.body.append(sheet);
  const assets = Array.from(sheet.querySelectorAll('img[src]'));
  await Promise.allSettled(assets.map(img => img.decode()));
  window.addEventListener('afterprint', () => sheet.remove(), { once: true });
  window.print();
}
