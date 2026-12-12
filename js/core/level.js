// Ratings are stored 1–99 but always shown out of 10 (70 → 7.0).
// Once friends have rated a player after real matches, that peer rating (p.peer, already out of 10)
// becomes his level: it is shown on his card and it drives the draw.
import { clamp } from './util.js';

/** One decimal, always: 7 → "7.0". */
export const fmt = v => (Math.round(Number(v) * 10) / 10).toFixed(1);
/** A stored 1–99 value shown out of 10. */
export const ten = v => fmt(Number(v) / 10);

/** His level out of 10: the peer rating when there is one, otherwise his ratings. */
export const level = (p, game) => (p && p.peer != null) ? p.peer : Math.round(game.overall(p)) / 10;
/** Same level on the 1–99 scale, for card colours. */
export const level99 = (p, game) => Math.round(level(p, game) * 10);

/** A copy of the player whose ratings are shifted so his overall matches the peer rating (used by the draw). */
export function forDraw(p, game) {
  if (!p || p.peer == null) return p;
  const d = p.peer * 10 - game.overall(p), q = { ...p };
  for (const s of game.stats) q[s.key] = clamp(Math.round(p[s.key] + d), 1, 99);
  return q;
}
