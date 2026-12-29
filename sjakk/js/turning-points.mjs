// SPDX-License-Identifier: GPL-3.0-only
import { uci } from './game.mjs';

export function assessmentValue(info) {
  return info.type === 'mate' ? Math.sign(info.value) * (1200 - Math.min(50, Math.abs(info.value)))
    : Math.max(-850, Math.min(850, info.value));
}

export function samplePlies(length, limit = 24) {
  if (length <= limit) return Array.from({ length }, (_, index) => index);
  return Array.from({ length: limit }, (_, index) => Math.round(index * (length - 1) / (limit - 1)));
}

export async function findTurningPoints(game, engine, { running, update }) {
  const plies = samplePlies(game.line.length);
  const results = [];
  for (const [index, ply] of plies.entries()) {
    if (!running()) throw new DOMException('Analysen vart avbroten.', 'AbortError');
    const position = game.at(ply);
    const played = game.line[ply];
    const best = await engine.search(position, { nodes: 9000 });
    if (!running()) throw new DOMException('Analysen vart avbroten.', 'AbortError');
    if (best.info && best.move !== uci(played)) {
      const actual = await engine.search(position, { nodes: 9000, rootMove: uci(played) });
      if (!running()) throw new DOMException('Analysen vart avbroten.', 'AbortError');
      if (actual.info) {
        const swing = (assessmentValue(best.info) - assessmentValue(actual.info)) * (position.turn === 'w' ? 1 : -1);
        if (swing >= 90) results.push({ ply, played, best: best.move, swing, actual: actual.info, suggested: best.info });
      }
    }
    update(index + 1, plies.length);
  }
  return { sampled: plies.length, points: results.sort((a, b) => b.swing - a.swing || a.ply - b.ply).slice(0, 5)
    .sort((a, b) => a.ply - b.ply) };
}
