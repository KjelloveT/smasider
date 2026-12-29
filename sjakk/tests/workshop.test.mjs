// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Game, positionKey, uci } from '../js/game.mjs';
import { repertoire } from '../js/opening-repertoire.mjs';
import { buildRepertoire, evidenceFor, WorkshopRound, workshopMatches } from '../js/opening-workshop.mjs';

const book = JSON.parse(readFileSync(new URL('../data/opningar.json', import.meta.url), 'utf8'));
const [italian, queens] = repertoire;

test('Alle kuraterte liner har bokgrunnlag og berre lovlege trekk', () => {
  assert.equal(repertoire.length, 28);
  const paths = repertoire.flatMap(entry => entry.lines.map(line => [...entry.start, ...line.moves].join(' ')));
  assert.equal(paths.length, 280);
  assert.equal(new Set(paths).size, 279);
  for (const entry of repertoire) {
    const choices = evidenceFor(entry, book);
    assert(choices.length >= 4, entry.id);
    const graph = buildRepertoire(entry, '', book);
    for (const line of choices) {
      assert(line.reference?.eco, line.name);
      const state = new Game();
      for (const move of [...entry.start, ...line.moves]) assert(state.move(move, { study: true }), line.name + '/' + move);
    }
    assert(graph.index.size > entry.lines.length);
  }
  assert.deepEqual(workshopMatches('ruy lopez berlin').map(entry => entry.id), ['spansk']);
  assert.deepEqual(workshopMatches('B22').map(entry => entry.id), ['siciliansk']);
  assert.deepEqual(workshopMatches('ruy lopez').map(entry => entry.id), ['spansk']);
  assert.equal(workshopMatches('ikkje ei opning').length, 0);
});

test('Motspel roterer på gjentekne forsøk for kvit og svart', () => {
  const whiteMemory = new Map();
  const defences = [];
  for (let example = 0; example < 3; example++) {
    const round = new WorkshopRound(italian, { side: 'w', memory: whiteMemory, book });
    round.move('f1c4');
    defences.push(uci(round.game.line.at(-1)));
  }
  assert.deepEqual(defences, ['f8c5','g8f6','f8e7']);
  const blackMemory = new Map();
  const replies = [];
  for (let example = 0; example < 2; example++) {
    const round = new WorkshopRound(italian, { side: 'b', memory: blackMemory, book });
    assert.equal(uci(round.game.line.at(-1)), 'f1c4');
    round.move('f8c5');
    replies.push(uci(round.game.line.at(-1)));
  }
  assert.deepEqual(replies, ['d2d3','c2c3']);
  const reopened = new WorkshopRound(italian, { side: 'w', seed: 1, book });
  reopened.move('f1c4');
  assert.equal(uci(reopened.game.line.at(-1)), 'g8f6');

});

test('To dokumenterte svar og same stilling frå ulik trekkrekkje', () => {
  const configure = { side: 'w', scope: 'avslege', book };
  const one = new WorkshopRound(queens, configure);
  const two = new WorkshopRound(queens, configure);
  one.move('c2c4'); two.move('c2c4');
  assert.deepEqual(one.options().map(edge => edge.move).sort(), ['b1c3','g1f3']);
  assert.match(one.move('b1c3'), /Fleire teoritrekk/);
  assert.match(two.move('g1f3'), /Fleire teoritrekk/);
  one.move('g1f3'); two.move('b1c3');
  assert.equal(positionKey(one.game.chess), positionKey(two.game.chess));
  assert(one.reachedTransposition && two.reachedTransposition);
});

test('Fallgruver endrar ikkje stillinga og hint skil mellom teori og spel', () => {
  const round = new WorkshopRound(italian, { side: 'w', scope: 'giuo', book });
  round.move('f1c4');
  const fen = round.game.chess.fen();
  assert.match(round.move('g2g4'), /Fallgruve/);
  assert.equal(round.game.chess.fen(), fen);
  assert.match(round.help(), /sentrum|utvikle/i);
  round.help();
  assert(round.marks.includes('d2') && round.marks.includes('c2'));
  round.help();
  assert.equal(round.arrow.length, 2);
  assert.match(round.help(), /d3.*c3/);
  assert.equal(round.game.chess.fen(), fen);
  assert(round.usedHint);
});

test('Italiensk viser namn, rett trugsmål og rett hint i den faktiske stillinga', () => {
  const memory = new Map();
  for (const [san, piece, target, threat, label, own] of [
    ['Bc5', 'b', 'c5', 'f2', /Giuoco Piano/, ['d2d3', 'c2c3']],
    ['Nf6', 'n', 'f6', 'e4', /to springarar/, ['d2d3', 'f3g5', 'd2d4']]
  ]) {
    const round = new WorkshopRound(italian, { side: 'w', memory, book });
    assert.deepEqual(round.game.line.map(move => move.san), ['e4', 'e5', 'Nf3', 'Nc6']);
    const feedback = round.move('f1c4');
    assert.equal(round.replies.at(-1).san, san);
    assert.equal(round.game.chess.get(target).type, piece);
    assert.equal(round.game.chess.get(target).color, 'b');
    assert(round.game.chess.attackers(threat, 'b').includes(target));
    assert.match(feedback, label);
    assert(feedback.includes(threat));
    const hint = round.help();
    assert.match(hint, label);
    assert(hint.includes(threat));
    const verified = round.options().map(edge => edge.move);
    assert(own.every(move => verified.includes(move)));
    round.help();
    assert.deepEqual(round.marks, [...new Set(verified.map(move => move.slice(0, 2)))]);
  }
});

test('Dronninggambit har ti greiner og ulike svar frå same stilling', () => {
  const groups = Object.groupBy(queens.lines, line => line.group);
  assert.deepEqual(Object.fromEntries(Object.entries(groups).map(([key, lines]) => [key, lines.length])), {
    avslege: 3, slavisk: 4, teke: 5, ortodoks: 4, carlsbad: 2, tarrasch: 4, 'semi-tarrasch': 3,
    'semi-slavisk': 3, chigorin: 3, albin: 2
  });
  const memory = new Map();
  const replies = new Set();
  for (let attempt = 0; attempt < 5; attempt++) {
    const exercise = new WorkshopRound(queens, { side: 'w', memory, book });
    assert.equal(exercise.game.line.at(-1).san, 'd5');
    const response = exercise.move('c2c4');
    const reply = exercise.replies.at(-1);
    replies.add(reply.move);
    assert.deepEqual(exercise.arrow, [reply.move.slice(0, 2), reply.move.slice(2)]);
    if (reply.move === 'b8c6') {
      assert.match(response, /Chigorin.*d4/);
      assert(exercise.game.chess.attackers('d4', 'b').includes('c6'));
      assert.match(exercise.help(), /springaren på c6 d4/);
    }
    if (reply.move === 'e7e5') {
      assert.match(response, /Albin-motgambit/);
      assert(exercise.game.chess.attackers('d4', 'b').includes('e5'));
      assert.match(exercise.help(), /e5 d4/);
    }
  }
  assert.deepEqual([...replies].sort(), ['b8c6','c7c6','d5c4','e7e5','e7e6']);
  const chigorin = new WorkshopRound(queens, { side: 'b', scope: 'chigorin', book });
  assert.deepEqual(chigorin.options().map(edge => edge.move), ['b8c6']);
  assert.match(chigorin.move('e7e6'), /utanfor denne teoripakka/);
  assert.equal(chigorin.answers, 0);
  assert.match(chigorin.move('b8c6'), /Dokumentert teoritrekk/);
});

test('Dokumentert øvingsline fungerer frå begge sider med to, fire og åtte eigne trekk', () => {
  const long = queens.lines.find(line => line.group === 'ortodoks' && line.moves.length >= 16);
  assert(long);
  const graph = buildRepertoire(queens, 'ortodoks', book);
  for (const side of ['w', 'b']) {
    for (const length of [2, 4, 8]) {
      const route = new Game();
      const memory = new Map();
      for (const move of queens.start) route.move(move, { study: true });
      for (const move of long.moves) {
        const key = positionKey(route.chess) + '|' + route.line.length;
        if (route.turn !== side) {
          const options = [...graph.index.get(key).next.keys()];
          const chosen = options.indexOf(move);
          assert(chosen >= 0);
          memory.set(key, chosen);
        }
        route.move(move, { study: true });
      }
      const round = new WorkshopRound(queens, { side, scope: 'ortodoks', length, memory, book });
      while (!round.done) {
        assert.equal(round.game.turn, side);
        const next = long.moves[round.game.line.length - queens.start.length];
        assert.match(round.move(next), /Dokumentert teoritrekk/);
      }
      assert.equal(round.answers, length);
    }
  }
});
