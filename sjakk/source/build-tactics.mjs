// SPDX-License-Identifier: GPL-3.0-only
import { spawn } from 'node:child_process';
import { createReadStream, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { Game, positionKey, uci } from '../js/game.mjs';

const themes = [
  ['gaffel', 'Gaffel', 'fork'], ['binding', 'Binding', 'pin'], ['spidding', 'Spidding', 'skewer'],
  ['avdekt-angrep', 'Avdekt angrep', 'discoveredAttack'], ['uverna-brikke', 'Uverna brikke', 'hangingPiece'],
  ['avleiing', 'Avleiing', 'deflection'], ['vinn-materiell', 'Vinn materiell', 'crushing'],
  ['forsvar', 'Forsvar', 'defensiveMove'], ['sluttspel', 'Sluttspel', 'endgame']
];
const header = 'PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes';
const budgets = [5000, 18000];
const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const balance = game => game.chess.board().flat().reduce((sum, piece) =>
  piece ? sum + (piece.color === 'w' ? 1 : -1) * value[piece.type] : sum, 0);
const localSource = new URL('./taktikk/', import.meta.url);
const localData = new URL('../data/', import.meta.url);
const [argument] = process.argv.slice(2);
const replay = argument === '--replay';
if (!argument) throw new Error('Bruk: node sjakk/source/build-tactics.mjs EKSPORT.csv eller --replay');

function play(game, move) {
  const next = new Game(game.chess.fen());
  return next.move(move, { study: true }) ? next : null;
}

class Analyzer {
  constructor() {
    const file = fileURLToPath(new URL('../vendor/stockfish-19.0.2/stockfish-19-lite-single.js', import.meta.url));
    this.child = spawn(process.execPath, [file], { stdio: ['pipe', 'pipe', 'inherit'] });
    this.lines = createInterface({ input: this.child.stdout })[Symbol.asyncIterator]();
  }

  send(command) { this.child.stdin.write(command + '\n'); }

  async until(prefix, receive = () => {}) {
    for (;;) {
      const { done, value } = await this.lines.next();
      if (done) throw new Error('Stockfish avslutta før ' + prefix);
      if (value.startsWith(prefix)) return value;
      receive(value);
    }
  }

  async init() {
    this.send('uci');
    await this.until('uciok');
    this.send('setoption name Hash value 16');
    this.send('isready');
    await this.until('readyok');
  }

  async scores(game, nodes, count) {
    this.send('ucinewgame');
    this.send('setoption name MultiPV value ' + count);
    this.send('isready');
    await this.until('readyok');
    this.send('position fen ' + game.chess.fen());
    this.send('go nodes ' + nodes);
    const latest = new Map();
    const best = await this.until('bestmove', line => {
      const match = line.match(/^info .*?multipv (\d+) score (cp|mate) (-?\d+)(.*?)\bpv ([a-h][1-8][a-h][1-8][qrbn]?)/);
      if (!match || /bound/.test(match[4])) return;
      const [, rank, kind, score, , move] = match;
      latest.set(Number(rank), { move, score: kind === 'cp' ? Number(score) : Math.sign(Number(score)) * 10000 });
    });
    const rows = [...latest.values()];
    return rows.some(row => row.move === best.split(' ')[1]) ? rows.sort((a, b) => b.score - a.score) : [];
  }

  async pair(game, count) {
    return [await this.scores(game, budgets[0], count), await this.scores(game, budgets[1], count)];
  }
}

function stable([low, high], margin) {
  if (!low.length || !high.length || Math.abs(low[0].score - high[0].score) > 95) return [];
  return high.filter(row => row.score >= high[0].score - margin &&
    low.some(candidate => candidate.move === row.move && candidate.score >= low[0].score - margin)).slice(0, 3);
}

function parse(row) {
  const [id, fen, line, rating, deviation, popularity, plays, types] = row.split(',');
  const tags = types?.split(' ') || [];
  const moves = line?.split(' ') || [];
  if (![4, 6].includes(moves.length) || Number(rating) < 750 || Number(rating) > 2250 ||
      Number(deviation) > 100 || Number(popularity) < 82 || Number(plays) < 250 ||
      tags.some(tag => /^mate|^repetition$|^zugzwang$/.test(tag)) || Number(fen.split(' ')[4]) > 65) return;
  return { id, fen, moves, rating: Number(rating), tags, raw: row.split(',').slice(0, 8).join(',') };
}

async function solve(entry, game, tag, engine) {
  const moves = entry.moves.slice(1);
  const goal = tag === 'defensiveMove' ? 'defend' : tag === 'endgame' ? 'advantage' : 'material';
  const minimum = goal === 'defend' ? -55 : goal === 'material' ? 105 : 150;
  const initial = balance(game);
  const sign = game.turn === 'w' ? 1 : -1;
  const gain = state => (balance(state) - initial) * sign;
  const seen = new Set([positionKey(new Game(entry.fen).chess)]);
  let state = game;
  for (const move of moves) {
    seen.add(positionKey(state.chess));
    state = play(state, move);
    if (!state || state.chess.isGameOver() || seen.has(positionKey(state.chess))) return;
  }

  async function check(position, ply, official) {
    const player = ply % 2 === 0;
    const choices = stable(await engine.pair(position, 4), player ? 45 : 85);
    const result = {};
    if (official && !choices.some(candidate => candidate.move === moves[ply])) return;
    for (const { move, score } of choices) {
      if (Math.abs(score) > 8000 || (player && score < minimum)) continue;
      const next = play(position, move);
      if (!next || next.chess.isGameOver()) continue;
      if (player) {
        const confirmed = (await engine.pair(next, 1)).map(rows => -rows[0]?.score);
        if (confirmed.some(s => !Number.isFinite(s) || s < minimum || s > 8000 || Math.abs(s - score) > 95)) continue;
        if (ply === moves.length - 1) {
          if (goal === 'material' && (gain(next) < 2 || next.legal.some(reply =>
            reply.captured && gain(play(next, uci(reply))) < 2))) continue;
          result[move] = {};
          continue;
        }
      }
      const branch = await check(next, ply + 1, official && move === moves[ply]);
      if (branch) result[move] = branch;
    }
    if (official && !Object.hasOwn(result, moves[ply])) return;
    if (!player && choices.some(({ move }) => !Object.hasOwn(result, move))) return;
    if (Object.keys(result).length) return result;
  }

  const tree = await check(game, 0, true);
  if (tree) return { id: entry.id, fen: game.chess.fen(), mate: 0, goal, rating: entry.rating,
    length: moves.length, tags: entry.tags, tree };
}

const selected = [];
if (!replay) {
  for await (const row of createInterface({ input: createReadStream(argument) })) {
    const entry = parse(row);
    if (entry) selected.push(entry);
  }
  mkdirSync(localSource, { recursive: true });
}
const seenIds = new Set(), seenPositions = new Set(), packs = [];
const analyzer = new Analyzer();
await analyzer.init();

function writeOrVerify(path, body) {
  if (!replay) writeFileSync(path, body);
  else if (readFileSync(path, 'utf8') !== body) throw new Error('Ulikt utfall: ' + path.pathname);
}

try {
  for (const [name, title, tag] of themes) {
    const id = 'taktikk-' + name;
    const source = new URL(id + '.csv', localSource);
    const rows = replay ? readFileSync(source, 'utf8').trim().split('\n').slice(1).map(parse)
      : selected.filter(entry => entry.tags.includes(tag) && !seenIds.has(entry.id));
    const distribution = new Map(), accepted = [], sources = [];
    for (const entry of rows) {
      if (accepted.length >= 12) break;
      const game = play(new Game(entry.fen), entry.moves[0]);
      if (!game || game.chess.isGameOver()) continue;
      const position = positionKey(game.chess);
      if (seenPositions.has(position)) continue;
      const bucket = game.turn + (entry.rating < 1400 ? '1' : entry.rating < 1750 ? '2' : '3');
      if ((distribution.get(bucket) || 0) >= 2) continue;
      const puzzle = await solve(entry, game, tag, analyzer);
      if (!puzzle) {
        if (replay) throw new Error('Fekk ikkje etterprøvd ' + entry.id);
        continue;
      }
      distribution.set(bucket, (distribution.get(bucket) || 0) + 1);
      seenIds.add(entry.id);
      seenPositions.add(position);
      accepted.push(puzzle);
      sources.push(entry.raw);
      console.log(id, entry.id, bucket, puzzle.length, Object.keys(puzzle.tree).length);
    }
    if (accepted.length !== 12) throw new Error('Manglar kontrollerte nøtter for ' + tag);
    writeOrVerify(source, header + '\n' + sources.join('\n') + '\n');
    const data = JSON.stringify({ version: 1, kind: 'tactics', title, tag, puzzles: accepted }) + '\n';
    writeOrVerify(new URL(id + '.json', localData), data);
    packs.push({ id, title, tag, mate: 0, count: accepted.length, bytes: Buffer.byteLength(data) });
  }
  writeOrVerify(new URL('taktikkpakkar.json', localData), JSON.stringify({ version: 1, packs }) + '\n');
} finally {
  analyzer.send('quit');
}
