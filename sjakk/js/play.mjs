// SPDX-License-Identifier: GPL-3.0-only
import { Game, other, sideName, uci } from './game.mjs';
import { Clock } from './clock.mjs';
import { Engine } from './engine.mjs';

export class Play {
  constructor(config, changed, started) {
    this.config = config;
    this.changed = changed;
    this.started = started;
    this.game = new Game(config.fen);
    this.engine = new Engine(config.variant);
    this.clock = config.minutes ? new Clock(config.minutes, config.increment) : null;
    this.clockHistory = [];
    this.held = Boolean(config.machine);
    this.busy = false;
    this.failed = false;
    this.engineReady = false;
    this.handoff = false;
    this.revision = 0;
  }

  get humanTurn() { return !this.config.machine || this.game.turn === this.config.human; }
  get canMove() { return !this.held && !this.busy && !this.handoff && !this.game.result && this.humanTurn; }

  async boot() {
    if (!this.config.machine) {
      this.clock?.start();
      this.started();
      return;
    }
    const revision = ++this.revision;
    this.busy = true;
    this.failed = false;
    this.changed('Gjer Stockfish klar …');
    try {
      await this.engine.probe();
      if (revision !== this.revision) return;
      this.engineReady = true;
      this.busy = false;
      this.held = false;
      this.clock?.start();
      this.started();
      this.next();
    } catch (error) {
      if (revision === this.revision) this.fail(error);
    }
  }

  fail(error) {
    this.busy = false;
    this.failed = true;
    this.held = true;
    this.clock?.pause(this.game.turn);
    this.changed(error.message + ' Du kan prøve motoren att eller halde fram to saman.');
  }

  stop() {
    this.revision++;
    this.engine.cancel();
    this.busy = false;
    this.clock?.pause(this.game.turn);
  }

  pause() {
    if ((this.held && !this.busy) || this.game.result) return;
    this.stop();
    this.held = true;
    this.changed('Partiet er på pause.');
  }

  resume() {
    if (!this.held || this.game.result) return;
    if (this.config.machine && (!this.engineReady || this.failed)) { this.boot(); return; }
    this.held = false;
    if (!this.handoff) this.clock?.start();
    this.started();
    this.next();
  }

  local() {
    this.stop();
    this.config.machine = false;
    this.failed = false;
    this.held = false;
    this.clock?.start();
    this.started();
  }

  timeout() {
    const turn = this.game.turn;
    if (!this.clock || this.held || this.game.adjudication || this.clock.remaining(turn) > 0) return false;
    this.finish('Tida er ute', other(turn));
    return true;
  }

  finish(reason, side) {
    if (this.game.result) return;
    this.stop();
    const winner = side && this.game.canPossiblyMate(side) ? side : undefined;
    this.game.end(reason + (side && !winner ? ' · matt er umogleg for ' + sideName(side).toLowerCase() : ''), winner);
    this.changed('');
  }

  make(notation, engineMove = false) {
    if ((!engineMove && !this.canMove) || this.held || this.game.result || this.handoff || this.timeout()) return false;
    const side = this.game.turn;
    const move = this.game.legal.find(candidate => uci(candidate) === notation);
    if (!move) return false;
    if (this.clock) {
      const before = this.clock.snapshot(side);
      if (!this.clock.move(side)) { this.timeout(); return false; }
      this.clockHistory.push(before);
    }
    this.game.move(notation);
    if (this.game.result) this.stop();
    if (this.config.handoff && !this.config.machine && !this.game.result) {
      this.handoff = true;
      this.clock?.pause(this.game.turn);
    }
    this.changed('', move);
    this.next();
    return true;
  }

  handOver() {
    this.handoff = false;
    if (!this.held) this.clock?.start();
    this.started();
  }

  undo() {
    if (!this.game.line.length) return;
    this.stop();
    const count = this.config.machine && this.humanTurn ? Math.min(2, this.game.line.length) : 1;
    for (let index = 0; index < count; index++) {
      this.game.undo();
      if (this.clock) this.clock.restore(this.clockHistory.pop());
    }
    this.handoff = false;
    if (!this.held) this.clock?.start();
    this.changed('Trekket er teke attende.');
    this.next();
  }

  async next() {
    if (this.humanTurn || this.held || this.busy || this.game.result) return;
    const revision = ++this.revision;
    const id = this.game.chess.fen();
    this.busy = true;
    this.changed('Stockfish tenkjer …');
    try {
      const millis = this.clock ? Math.max(5, Math.min(420, this.clock.remaining(this.game.turn) - 80)) : 420;
      const { move } = await this.engine.search(this.game, { skill: this.config.skill, millis });
      if (revision !== this.revision || id !== this.game.chess.fen()) return;
      this.busy = false;
      if (!this.make(move, true) && !this.game.result) this.fail(new Error('Motortrekket passa ikkje til stillinga.'));
    } catch (error) {
      if (revision === this.revision) this.fail(error);
    }
  }
}
