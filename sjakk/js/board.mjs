// SPDX-License-Identifier: GPL-3.0-only
import { files, pieceNames, sideName } from './game.mjs';

const asset = piece => new URL('../pieces/' + piece.color + piece.type.toUpperCase() + '.svg', import.meta.url);
const svgNS = 'http://www.w3.org/2000/svg';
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
    this.arrows = document.createElementNS(svgNS, 'svg');
    this.arrows.setAttribute('viewBox', '0 0 8 8');
    this.arrows.setAttribute('aria-hidden', 'true');
    this.arrows.classList.add('board-arrows');
    root.append(this.arrows);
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

  render({ game, diagram, selected, targets = [], marks = [], arrow = [], last, flipped, coordinates, outerCoordinates = false }) {
    const focused = this.root.contains(document.activeElement);
    const previous = this.active;
    const reversed = this.flipped !== flipped;
    this.flipped = flipped;
    if (this.root.parentElement?.classList.contains('board-frame')) {
      this.renderCoordinates(flipped, outerCoordinates);
    }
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
      rank.textContent = coordinates && !outerCoordinates && col === 0 ? square[1] : '';
      file.textContent = coordinates && !outerCoordinates && row === 7 ? square[0] : '';
    });
    this.renderArrow(arrow);
    this.setActive(previous);
    if (focused && reversed) this.focus();
  }

  renderCoordinates(flipped, visible) {
    const frame = this.root.parentElement;
    frame.classList.toggle('board-frame--outer', visible);
    for (const [className, symbols] of [
      ['board-ranks', flipped ? '12345678' : '87654321'],
      ['board-files', flipped ? 'hgfedcba' : 'abcdefgh']
    ]) {
      const rail = frame.querySelector('.' + className);
      rail.hidden = !visible;
      if (visible && rail.textContent !== symbols) {
        rail.replaceChildren(...Array.from(symbols, symbol => {
          const label = document.createElement('span');
          label.textContent = symbol;
          return label;
        }));
      }
    }
  }

  renderArrow([from, to], append=false) {
    if(!append) this.arrows.replaceChildren();
    if (!from || !to || from === to) return;
    const point = square => {
      const index = this.order.findIndex(({ cell }) => cell.dataset.square === square);
      return [index % 8 + .5, Math.floor(index / 8) + .5];
    };
    const [x, y] = point(from);
    const [tx, ty] = point(to);
    const length = Math.hypot(tx - x, ty - y);
    const [dx, dy] = [(tx - x) / length, (ty - y) / length];
    const [tipX, tipY] = [tx - dx * .15, ty - dy * .15];
    const [baseX, baseY] = [tipX - dx * .42, tipY - dy * .42];
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M ' + x + ' ' + y + ' L ' + baseX + ' ' + baseY);
    this.arrows.append(path);
    const tip = document.createElementNS(svgNS, 'polygon');
    tip.setAttribute('points', [[tipX, tipY], [baseX - dy * .25, baseY + dx * .25],
      [baseX + dy * .25, baseY - dx * .25]].map(pair => pair.join(',')).join(' '));
    this.arrows.append(tip);
  }

}
