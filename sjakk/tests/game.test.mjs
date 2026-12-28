import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Chess } from '../../_libs/chess-js-1.4.0/chess.mjs';
import { Game, importGame, positionKey, readFen, uci } from '../js/game.mjs';
import { Clock } from '../js/clock.mjs';

test('perft frå start og Kiwipete', () => {
  const chess = new Chess();
  assert.deepEqual([1, 2, 3, 4].map(depth => chess.perft(depth)), [20, 400, 8902, 197281]);
  const special = readFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  assert.deepEqual([1, 2, 3].map(depth => special.perft(depth)), [48, 2039, 97862]);
});

test('rokade, en passant, binding, forvandling og full angre', () => {
  for (const side of ['w', 'b']) {
    const game = new Game('r3k2r/8/8/8/8/8/8/R3K2R ' + side + ' KQkq - 0 1');
    const rank = side === 'w' ? 1 : 8;
    for (const target of ['g', 'c']) {
      assert.ok(game.move('e' + rank + target + rank));
      game.undo();
      assert.equal(game.chess.fen(), game.start);
    }
  }
  const valid = new Game('7k/8/8/3pP3/8/8/8/K7 w - d6 0 1');
  assert.ok(valid.move('e5d6'));
  valid.undo();
  assert.equal(valid.chess.fen(), valid.start);
  const pinned = new Game('k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  assert.equal(pinned.move('e5d6'), null);
  assert.equal(positionKey(pinned.chess).split(' ').at(-1), '-');
  const promotion = new Game('1r5k/P7/8/8/8/8/8/K7 w - - 0 1');
  assert.equal(promotion.legal.filter(move => move.promotion).length, 8);
  assert.ok(promotion.move('a7b8n'));
  assert.equal(promotion.chess.get('b8').type, 'n');
});

test('krav ved tredje og 50, automatisk ved femte og 75, matt fyrst', () => {
  const game = new Game();
  const loop = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  for (let index = 0; index < 7; index++) assert.ok(game.move(loop[index % 4]));
  assert.equal(game.claimReason('f6g8'), 'Tre like stillingar');
  for (let index = 7; index < 16; index++) assert.ok(game.move(loop[index % 4]));
  assert.equal(game.result.reason, 'Fem like stillingar');
  const base = '7k/8/8/8/8/8/R7/K7 w - - ';
  const fifty = new Game(base + '99 51');
  assert.equal(fifty.claimReason('a2a3'), '50 trekk utan bondetrekk eller slag');
  assert.ok(fifty.claim('a2a3'));
  assert.equal(fifty.line.length, 0);
  const seventyFive = new Game(base + '149 76');
  seventyFive.move('a2a3');
  assert.equal(seventyFive.result.reason, '75 trekk utan bondetrekk eller slag');
  const mate = new Game('7k/5Q2/6K1/8/8/8/8/8 w - - 149 76');
  mate.move('f7g7');
  assert.deepEqual(mate.result, { reason: 'Sjakk matt', winner: 'w' });
  const stalemate = new Game(mate.start);
  stalemate.move('f7e6');
  assert.equal(stalemate.result.reason, 'Patt');
});

test('FEN-rettar, umoglege stillingar og anonym PGN-rundtur', () => {
  for (const fen of [
    '8/8/8/8/8/8/4k3/4K3 w - - 0 1',
    '4k3/8/8/8/8/8/8/4K3 w K - 0 1',
    '4k3/8/8/8/8/8/8/4K3 b - e3 0 1',
    '4k3/8/8/8/8/8/4R3/4K3 w - - 0 1'
  ]) assert.throws(() => readFen(fen));
  const game = new Game('7k/8/8/8/8/8/R7/K7 b - - 0 34');
  game.move('h8g7');
  game.move('a2a7');
  const pgn = game.exportPgn();
  assert.match(pgn, /34\. \.\.\. Kg7/);
  const imported = importGame(pgn).game;
  assert.equal(imported.chess.fen(), game.chess.fen());
  assert.deepEqual(imported.line.map(uci), game.line.map(uci));
  const personal = importGame('[White "Namn"]\n\n1. e4 (1. d4) e5 {Tekst} 2. Nf3 *');
  assert.ok(personal.simplified);
  assert.doesNotMatch(personal.game.exportPgn(), /Namn|Tekst|d4/);
  assert.throws(() => importGame('1. e4 (((((((((((((e5 *'));
});

test('monoton klokke, bonus, pause og tidsfall', () => {
  let time = 0;
  const clock = new Clock(1, 5, () => time);
  clock.start();
  time = 4000;
  assert.equal(clock.move('w'), true);
  assert.equal(clock.times.w, 61000);
  time = 10000;
  clock.pause('b');
  assert.equal(clock.times.b, 54000);
  time = 50000;
  assert.equal(clock.remaining('b'), 54000);
  clock.start();
  time = 104000;
  assert.equal(clock.move('b'), false);
  assert.equal(clock.times.b, 0);
});

test('rokade skil angripne konge- og tårnruter, en passant fell bort', () => {
  const throughCheck = new Game('1k3r2/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  assert.equal(throughCheck.move('e1g1'), null);
  assert.ok(throughCheck.move('e1c1'));
  const rookLine = new Game('1r2k3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  assert.ok(rookLine.move('e1c1'));
  const moved = new Game('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
  for (const move of ['h1h2','e8d8','h2h1','d8e8']) assert.ok(moved.move(move));
  assert.equal(moved.move('e1g1'), null);
  const expired = new Game('7k/8/8/3pP3/8/8/8/K7 w - d6 0 1');
  assert.ok(expired.move('a1a2'));
  assert.ok(expired.move('h8h7'));
  assert.equal(expired.move('e5d6'), null);
});

test('tidsfall: skil lone materialrestar frå mogleg hjelpmatt', () => {
  const lone = new Game('7k/8/8/8/8/8/8/K1N5 w - - 0 1');
  assert.equal(lone.canPossiblyMate('w'), false);
  const help = new Game('7k/7p/8/8/8/8/8/K1N5 w - - 0 1');
  assert.equal(help.canPossiblyMate('w'), true);
  assert.equal(help.canPossiblyMate('b'), true);
});
