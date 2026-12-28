// SPDX-License-Identifier: GPL-3.0-only
import { Game, files, pieceNames, sideName } from './game.mjs';
import { button, element, selectField } from './ui.mjs';

const names = ['k', 'q', 'r', 'b', 'n', 'p'];
const palette = [['', 'Fjern brikka']];
for (const color of ['w', 'b']) {
  for (const type of names) palette.push([color + type, sideName(color) + ' ' + pieceNames[type]]);
}

function inputField(label, type, attrs) {
  const wrapper = element('label', label, 'vp-field');
  const input = element('input', '', 'vp-input');
  Object.assign(input, { type, ...attrs });
  wrapper.append(input);
  return { wrapper, input };
}

export class PositionEditor {
  constructor(update, accept) {
    this.update = update;
    this.diagram = {};
    this.palette = selectField('Brikke som skal setjast ut', palette, 'wk');
    this.side = selectField('Side i trekket', [['w', 'Kvit'], ['b', 'Svart']]);
    this.castling = inputField('Rokaderettar (KQkq eller -)', 'text', { maxLength: 4, value: '-' });
    this.target = inputField('En passant-rute (til dømes d6 eller -)', 'text', { maxLength: 2, value: '-' });
    this.half = inputField('Halvtrekk utan slag eller bondetrekk', 'number', { min: 0, max: 999999, value: 0, required: true });
    this.full = inputField('Trekknummer', 'number', { min: 1, max: 999999, value: 1, required: true });
    this.form = element('form', '', 'chess-form');
    const controls = element('div', '', 'chess-selectors');
    controls.append(this.palette.wrapper, this.side.wrapper, this.castling.wrapper,
      this.target.wrapper, this.half.wrapper, this.full.wrapper);
    const begin = button('Bruk stillinga', () => {}, 'primary');
    begin.type = 'submit';
    const buttons = element('div', '', 'chess-actions');
    buttons.append(begin, button('Vanleg startstilling', () => this.reset(new Game())),
      button('Tøm brettet', () => this.reset()));
    this.form.append(controls, buttons);
    this.form.addEventListener('submit', event => {
      event.preventDefault();
      try {
        const game = new Game(this.fen());
        this.castling.input.removeAttribute('aria-invalid');
        this.target.input.removeAttribute('aria-invalid');
        accept(game);
      } catch (error) {
        if (error.message.includes('rokade')) this.castling.input.setAttribute('aria-invalid', 'true');
        if (error.message.includes('passant')) this.target.input.setAttribute('aria-invalid', 'true');
        this.update(error.message);
      }
    });
  }

  put(square) {
    const [color, type] = this.palette.select.value;
    if (type) this.diagram[square] = { color, type };
    else delete this.diagram[square];
    this.update(type ? square + ' · ' + sideName(color).toLowerCase() + ' ' + pieceNames[type] + '.' : square + ' er tom.');
  }

  reset(game) {
    this.diagram = {};
    this.castling.input.removeAttribute('aria-invalid');
    this.target.input.removeAttribute('aria-invalid');
    if (!game) {
      this.side.select.value = 'w';
      this.castling.input.value = this.target.input.value = '-';
      this.half.input.value = '0';
      this.full.input.value = '1';
      this.update('Brettet er tomt.');
      return;
    }
    const [, turn, rights, target, half, full] = game.chess.fen().split(' ');
    for (const piece of game.chess.board().flat().filter(Boolean)) this.diagram[piece.square] = piece;
    this.side.select.value = turn;
    this.castling.input.value = rights;
    this.target.input.value = target;
    this.half.input.value = half;
    this.full.input.value = full;
    this.update('Startstillinga er sett opp.');
  }

  fen() {
    const ranks = [];
    for (let rank = 8; rank >= 1; rank--) {
      let row = '', empty = 0;
      for (const file of files) {
        const piece = this.diagram[file + rank];
        if (!piece) { empty++; continue; }
        if (empty) { row += empty; empty = 0; }
        row += piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
      }
      if (empty) row += empty;
      ranks.push(row);
    }
    return [ranks.join('/'), this.side.select.value, this.castling.input.value.trim() || '-',
      this.target.input.value.trim() || '-', this.half.input.value, this.full.input.value].join(' ');
  }
}
