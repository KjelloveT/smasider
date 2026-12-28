// SPDX-License-Identifier: GPL-3.0-only
import { files, pieceNames, sideName } from './game.mjs';

const asset = piece => new URL('../pieces/' + piece.color + piece.type.toUpperCase() + '.svg', import.meta.url);
const steps = {
  ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0]
};

export class Board {
  constructor(root, choose, cancel, drop) {
    this.root = root;
    this.active = 'a1';
    this.flipped = false;
    this.cells = new Map();
    this.order = [];
    for (let row = 0; row < 8; row++) {
      const line = document.createElement('div');
      line.className = 'board-row';
      line.setAttribute('role', 'row');
      root.append(line);
      for (let col = 0; col < 8; col++) {
        const cell = document.createElement('div');
        const piece = document.createElement('img');
        const rank = document.createElement('span');
        const file = document.createElement('span');
        cell.className = 'square';
        cell.setAttribute('role', 'gridcell');
        piece.alt = '';
        piece.draggable = false;
        rank.className = 'square-rank';
        file.className = 'square-file';
        rank.setAttribute('aria-hidden', 'true');
        file.setAttribute('aria-hidden', 'true');
        cell.append(piece, rank, file);
        line.append(cell);
        this.order.push({ cell, piece, rank, file });
        cell.addEventListener('focus', () => this.setActive(cell.dataset.square));
        cell.addEventListener('click', () => choose(cell.dataset.square));
        cell.addEventListener('dragstart', event => {
          this.dragging = cell.dataset.square;
          event.dataTransfer.setData('text/plain', this.dragging);
          event.dataTransfer.effectAllowed = 'move';
        });
        cell.addEventListener('dragend', () => { this.dragging = null; });
        cell.addEventListener('dragover', event => { if (this.dragging) event.preventDefault(); });
        cell.addEventListener('drop', event => {
          if (!this.dragging) return;
          event.preventDefault();
          drop(this.dragging, cell.dataset.square);
        });
      }
    }
    root.addEventListener('keydown', event => {
      const delta = steps[event.key];
      if (delta) {
        event.preventDefault();
        const index = this.order.findIndex(({ cell }) => cell.dataset.square === this.active);
        const row = Math.max(0, Math.min(7, Math.floor(index / 8) + delta[0]));
        const col = Math.max(0, Math.min(7, index % 8 + delta[1]));
        this.order[row * 8 + col].cell.focus();
      } else if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        choose(this.active);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        cancel();
      }
    });
  }

  setActive(square) {
    this.cells.get(this.active)?.cell.setAttribute('tabindex', '-1');
    this.active = square;
    this.cells.get(square)?.cell.setAttribute('tabindex', '0');
  }

  focus(square = this.active) { this.cells.get(square)?.cell.focus(); }

  render({ game, diagram, selected, targets = [], marks = [], last, flipped, coordinates }) {
    const focused = this.root.contains(document.activeElement);
    const previous = this.active;
    const reversed = this.flipped !== flipped;
    this.flipped = flipped;
    this.cells.clear();
    this.order.forEach(({ cell, piece, rank, file }, index) => {
      const row = Math.floor(index / 8), col = index % 8;
      const square = files[flipped ? 7 - col : col] + (flipped ? row + 1 : 8 - row);
      this.cells.set(square, { cell });
      cell.dataset.square = square;
      cell.classList.toggle('dark', Boolean((row + col) % 2));
      const occupant = diagram ? diagram[square] : game?.chess.get(square);
      const target = targets.includes(square);
      const marked = marks.includes(square);
      const check = occupant?.type === 'k' && occupant.color === game?.turn && game.chess.isCheck();
      cell.classList.toggle('selected', square === selected);
      cell.classList.toggle('target', target && !occupant);
      cell.classList.toggle('capture', target && Boolean(occupant));
      cell.classList.toggle('marked', marked);
      cell.classList.toggle('last', last?.includes(square) || false);
      cell.classList.toggle('check', Boolean(check));
      cell.draggable = Boolean(occupant);
      const label = [square];
      if (occupant) {
        label.push(sideName(occupant.color).toLowerCase() + ' ' + pieceNames[occupant.type]);
        const url = asset(occupant).href;
        if (piece.src !== url) piece.src = url;
      }
      piece.hidden = !occupant;
      if (square === selected) label.push('vald');
      if (target) label.push(occupant ? 'lovleg slag' : 'lovleg mål');
      if (marked) label.push('markert');
      if (check) label.push('i sjakk');
      cell.setAttribute('aria-label', label.join(', '));
      cell.tabIndex = -1;
      rank.textContent = coordinates && col === 0 ? square[1] : '';
      file.textContent = coordinates && row === 7 ? square[0] : '';
    });
    this.setActive(previous);
    if (focused && reversed) this.focus();
  }
}
