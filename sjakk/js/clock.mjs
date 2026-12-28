// SPDX-License-Identifier: GPL-3.0-only
export class Clock {
  constructor(minutes, increment, now = () => performance.now()) {
    this.times = { w: minutes * 60000, b: minutes * 60000 };
    this.increment = increment * 1000;
    this.now = now;
    this.started = null;
  }

  start() { this.started = this.now(); }

  remaining(side) {
    return Math.max(0, this.times[side] - (this.started === null ? 0 : this.now() - this.started));
  }

  pause(side) {
    this.times[side] = this.remaining(side);
    this.started = null;
  }

  move(side) {
    this.pause(side);
    if (!this.times[side]) return false;
    this.times[side] += this.increment;
    this.start();
    return true;
  }

  snapshot(side) { return { ...this.times, [side]: this.remaining(side) }; }

  restore(times) {
    this.times = { ...times };
    this.started = null;
  }
}
