// SPDX-License-Identifier: GPL-3.0-only
import { Game, uci } from './game.mjs';

const workerUrls = {
  lite: new URL('../vendor/stockfish-19.0.2/stockfish-19-lite-single.js', import.meta.url),
  full: new URL('../vendor/stockfish-19.0.2-full/stockfish-19-single.js', import.meta.url)
};
export const ENGINE = 'Stockfish 19 Lite';

export class Engine {
  constructor(variant = 'lite') {
    this.variant = variant;
    this.label = variant === 'full' ? 'Stockfish 19 Full' : ENGINE;
    this.cancel = () => {};
  }

  search(game, { skill = 20, millis = 350, nodes, rootMove } = {}) {
    this.cancel();
    if (typeof Worker !== 'function' || typeof WebAssembly !== 'object') {
      return Promise.reject(new Error('Nettlesaren manglar støtte for den lokale motoren.'));
    }
    const legal = new Set(game.legal.map(uci));
    if (rootMove && !legal.has(rootMove)) return Promise.reject(new Error('Trekket kan ikkje analyserast.'));
    if (!legal.size) return Promise.resolve({ move: null });
    return new Promise((resolve, reject) => {
      const worker = new Worker(workerUrls[this.variant]);
      let active = true;
      let info = null;
      let phase = 'uci';
      const options = new Set();
      const finish = (error, value) => {
        if (!active) return;
        active = false;
        clearTimeout(timeout);
        worker.terminate();
        if (error) reject(error);
        else resolve(value);
      };
      const timeout = setTimeout(() => finish(new Error('Motoren brukte for lang tid.')), 18000);
      this.cancel = () => finish(new DOMException('Søket vart avbrote.', 'AbortError'));
      const send = line => worker.postMessage(line);
      worker.onerror = event => {
        event.preventDefault();
        finish(new Error('Klarte ikkje starte den lokale motoren.'));
      };
      worker.onmessageerror = () => finish(new Error('Klarte ikkje lese motorsvaret.'));
      worker.onmessage = ({ data }) => {
        if (typeof data !== 'string') return;
        for (const reply of data.trim().split(/\r?\n/)) {
          const option = /^option name (.+?) type /.exec(reply);
          if (option) options.add(option[1]);
          if (reply === 'uciok' && phase === 'uci') {
            phase = 'ready';
            if (options.has('Hash')) send('setoption name Hash value 16');
            if (options.has('Skill Level')) send('setoption name Skill Level value ' + skill);
            send('ucinewgame');
            send('isready');
          }
          if (reply === 'readyok' && phase === 'ready') {
            phase = 'search';
            send('position ' + game.enginePosition());
            const budget = nodes ? 'nodes ' + nodes : 'movetime ' + millis;
            send('go ' + budget + (rootMove ? ' searchmoves ' + rootMove : ''));
          }
          if (phase !== 'search') continue;
          const score = /^info depth (\d+).*? score (cp|mate) (-?\d+).*? pv ([a-h1-8qrbn ]+)/.exec(reply);
          if (score && !/\b(upperbound|lowerbound)\b/.test(reply)) {
            const time = /\btime (\d+)/.exec(reply);
            info = { depth: +score[1], type: score[2], value: +score[3] * (game.turn === 'w' ? 1 : -1),
              pv: score[4].trim().split(/ +/), time: Number(time?.[1] || 0) };
          }
          const best = /^bestmove (\S+)/.exec(reply);
          if (!best) continue;
          if (!legal.has(best[1]) || (rootMove && best[1] !== rootMove)) {
            finish(new Error('Motoren sende eit ulovleg trekk.'));
            continue;
          }
          if (info) {
            const line = game.at(game.line.length);
            if (info.pv[0] !== best[1] || !info.pv.every(move => line.move(move, { study: true }))) info = null;
          }
          finish(null, { move: best[1], info });
        }
      };
      send('uci');
    });
  }

  async probe() {
    if (this.variant === 'full') {
      // GET also reaches the service worker when navigator.onLine is stale.
      const asset = await fetch(workerUrls.full).catch(() => null);
      if ((!asset?.ok || !/javascript|ecmascript/.test(asset.headers.get('Content-Type') || ''))) {
        throw new Error('Fullmotoren manglar. Vel Lite eller legg inn fullpakken fyrst.');
      }
    }
    const answer = await this.search(new Game('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1'), { nodes: 1600 });
    if (!['f7g7', 'f7h7', 'f7f8', 'f7e8'].includes(answer.move)) throw new Error('Motoren greidde ikkje kontrollstillinga.');
  }
}
