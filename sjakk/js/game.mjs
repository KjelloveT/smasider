// SPDX-License-Identifier: GPL-3.0-only
import { Chess, DEFAULT_POSITION, validateFen } from '../../_libs/chess-js-1.4.0/chess.mjs';

export const files = 'abcdefgh';
export const pieceNames = { k: 'konge', q: 'dronning', r: 'tårn', b: 'løpar', n: 'springar', p: 'bonde' };
export const sideName = color => color === 'w' ? 'Kvit' : 'Svart';
export const uci = move => move.from + move.to + (move.promotion || '');
export const positionKey = game => game.fen().split(' ').slice(0, 4).join(' ');
export const resultToken = winner => winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2';
export const other = color => color === 'w' ? 'b' : 'w';
const invalid = message => { throw new Error(message); };

export function readFen(input) {
  const text = input.trim().replace(/\s+/g, ' ');
  const [layout, turn, rights, target, half, full] = text.split(' ');
  if (text.length > 120 || text.split(' ').length !== 6 ||
      !/^\d{1,6}$/.test(half) || !/^\d{1,6}$/.test(full) ||
      !/^(?:-|K?Q?k?q?)$/.test(rights) || !validateFen(text).ok) {
    invalid('Sjekk dei seks FEN-felta: brikker, side, rokade, en passant og dei to teljarane.');
  }
  const game = new Chess(text);
  const pieces = game.board().flat().filter(Boolean);
  for (const color of ['w', 'b']) {
    const side = pieces.filter(piece => piece.color === color);
    const pawns = side.filter(piece => piece.type === 'p').length;
    const original = { q: 1, r: 2, b: 2, n: 2 };
    const promoted = Object.entries(original).reduce((sum, [type, count]) =>
      sum + Math.max(0, side.filter(piece => piece.type === type).length - count), 0);
    if (side.length > 16 || pawns > 8 || promoted > 8 - pawns) invalid('Ei side har for mange brikker.');
  }
  const behind = other(turn);
  const king = pieces.find(piece => piece.type === 'k' && piece.color === behind);
  if (game.isAttacked(king.square, turn)) invalid(sideName(behind) + ' står i sjakk, men ventar på tur.');
  const expected = [['K', 'w', 'e1', 'h1'], ['Q', 'w', 'e1', 'a1'], ['k', 'b', 'e8', 'h8'], ['q', 'b', 'e8', 'a8']];
  for (const [right, color, kingSquare, rookSquare] of expected) {
    if (rights.includes(right) && (game.get(kingSquare)?.color !== color ||
        game.get(kingSquare)?.type !== 'k' || game.get(rookSquare)?.color !== color ||
        game.get(rookSquare)?.type !== 'r')) invalid('Kongen og tårnet må stå på startrutene for å ha rokaderett.');
  }
  if (target !== '-') {
    const [file, rank] = target;
    const pawn = game.get(file + (turn === 'w' ? '5' : '4'));
    if (rank !== (turn === 'w' ? '6' : '3') || game.get(target) ||
        game.get(file + (turn === 'w' ? '7' : '2')) || Number(half) !== 0 ||
        pawn?.type !== 'p' || pawn.color !== behind) invalid('Det går ikkje eit dobbelsteg til det oppgjevne en passant-feltet.');
  }
  return game;
}

export class Game {
  constructor(fen = DEFAULT_POSITION) {
    this.chess = readFen(fen);
    this.start = this.chess.fen();
    this.line = [];
    this.keys = [positionKey(this.chess)];
    this.adjudication = null;
  }

  get turn() { return this.chess.turn(); }
  get legal() { return this.chess.moves({ verbose: true }); }

  automatic() {
    if (this.chess.isCheckmate()) return { reason: 'Sjakk matt', winner: other(this.turn) };
    if (this.chess.isStalemate()) return { reason: 'Patt' };
    if (this.chess.isInsufficientMaterial()) return { reason: 'Daud stilling' };
    if (this.occurrences(this.keys.at(-1)) >= 5) return { reason: 'Fem like stillingar' };
    if (Number(this.chess.fen().split(' ')[4]) >= 150) return { reason: '75 trekk utan bondetrekk eller slag' };
    return null;
  }

  get result() { return this.adjudication || this.automatic(); }

  occurrences(key) {
    return this.keys.filter(previous => previous === key).length;
  }

  claimReason(proposed) {
    if (this.result) return '';
    let chess = this.chess;
    if (proposed) {
      const move = this.legal.find(candidate => uci(candidate) === proposed);
      if (!move) return '';
      chess = new Chess(this.chess.fen());
      chess.move(move);
      if (chess.isCheckmate()) return '';
    }
    if (this.occurrences(positionKey(chess)) + Number(Boolean(proposed)) >= 3) return 'Tre like stillingar';
    if (Number(chess.fen().split(' ')[4]) >= 100) return '50 trekk utan bondetrekk eller slag';
    return '';
  }

  claim(proposed) {
    const reason = this.claimReason(proposed);
    if (!reason) return false;
    this.adjudication = { reason };
    return true;
  }

  move(notation, { study = false } = {}) {
    if (!study && this.result) return null;
    const coordinate = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(notation);
    const input = coordinate ? { from: notation.slice(0, 2), to: notation.slice(2, 4), promotion: notation[4] } : notation;
    let move;
    try { move = this.chess.move(input, { strict: true }); } catch { return null; }
    this.line.push(move);
    this.keys.push(positionKey(this.chess));
    return move;
  }

  undo() {
    this.adjudication = null;
    if (!this.line.length) return;
    this.line.pop();
    this.keys.pop();
    this.chess.undo();
  }

  at(ply) {
    const game = new Game(this.start);
    for (const move of this.line.slice(0, ply)) game.move(uci(move), { study: true });
    return game;
  }

  enginePosition() {
    const start = this.start === DEFAULT_POSITION ? 'startpos' : 'fen ' + this.start;
    return start + (this.line.length ? ' moves ' + this.line.map(uci).join(' ') : '');
  }

  end(reason, winner) {
    this.adjudication = { reason, winner };
  }

  // Cases where the side demonstrably cannot ever deliver mate. Locked
  // material configurations beyond these cases need manual adjudication.
  canPossiblyMate(color) {
    const pieces = this.chess.board().flat().filter(piece => piece && piece.type !== 'k');
    const own = pieces.filter(piece => piece.color === color);
    if (!own.length || this.chess.isInsufficientMaterial()) return false;
    if (own.length === 1 && own[0].type === 'n' &&
        !pieces.some(piece => piece.color !== color && piece.type !== 'q')) return false;
    const bishopColor = square => (files.indexOf(square[0]) + Number(square[1])) % 2;
    if (own.every(piece => piece.type === 'b') && pieces.every(piece =>
      piece.type === 'q' || (piece.type === 'b' && bishopColor(piece.square) === bishopColor(own[0].square)))) return false;
    return true;
  }

  exportPgn() {
    const clean = new Chess(this.start);
    for (const move of this.line) clean.move(move);
    for (const key of ['Event', 'Site', 'Date', 'Round', 'White', 'Black']) clean.removeHeader(key);
    clean.setHeader('Result', this.result ? resultToken(this.result.winner) : '*');
    return clean.pgn({ maxWidth: 72 }) + '\n';
  }
}

export function importGame(input) {
  const text = input.trim();
  if (!text || text.length > 64000) invalid('Lim inn ei stilling eller eit parti på høgst 64 000 teikn.');
  if (!text.includes('\n') && /^[prnbqkPRNBQK1-8]+\//.test(text)) return { game: new Game(text), simplified: false };
  const simplified = /[({;]|\$\d/.test(text);
  // Remove annotations and sidelines before the upstream recursive parser.
  let main = '', depth = 0, comment = '';
  for (const char of text) {
    if (comment) {
      if (char === comment) { comment = ''; if (!depth) main += ' '; }
      continue;
    }
    if (char === '{') { comment = '}'; continue; }
    if (char === ';') { comment = '\n'; continue; }
    if (char === '(') {
      if (++depth > 12) invalid('Partiet har for djupe sidegreiner.');
      if (depth === 1) main += ' ';
      continue;
    }
    if (char === ')') {
      if (--depth < 0) invalid('Ei sidegrein manglar opning.');
      continue;
    }
    if (!depth) main += char;
  }
  if (depth || comment === '}') invalid('Ein kommentar eller ei sidegrein er ufullstendig.');
  const parsed = new Chess();
  try { parsed.loadPgn(main, { strict: true }); } catch { invalid('Partiet har eit ugyldig trekk eller ukjend PGN-form.'); }
  const moves = parsed.history({ verbose: true });
  if (moves.length > 600) invalid('Partiet inneheld meir enn 600 halvtrekk.');
  if (!moves.length && !parsed.getHeaders().FEN) invalid('Fann korkje trekk eller ei startstilling.');
  const game = new Game(parsed.getHeaders().FEN || DEFAULT_POSITION);
  for (const move of moves) if (!game.move(uci(move), { study: true })) invalid('Eit trekk passar ikkje til startstillinga.');
  const result = parsed.getHeaders().Result;
  if (result && result !== '*' && !game.result) {
    game.end('Resultat frå PGN', { '1-0': 'w', '0-1': 'b' }[result]);
  }
  return { game, simplified };
}

export function nameMove(move) {
  const promotion = move.promotion ? ', blir ' + pieceNames[move.promotion] : '';
  const action = move.captured ? ' slår på ' : ' går til ';
  if (move.san.startsWith('O-O')) return move.san.startsWith('O-O-O') ? 'Lang rokade' : 'Kort rokade';
  return pieceNames[move.piece] + ' frå ' + move.from + action + move.to + promotion;
}
