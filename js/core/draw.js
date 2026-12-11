// Team draw engine, the same for every game.
// It tries every way to split the ticked players into two equal sides, scores each split
// with the game's own rules (game.evaluateTeam + game.balanceCost), keeps the fairest ones,
// and picks one of those at random so every draw is different but still fair.
import { shuffle, pick } from './util.js';
import { newTeamNames } from './lang.js';

export function evaluate(game, ids, byId) {
  const ps = ids.map(id => byId.get(id)).filter(Boolean);
  return ps.length ? game.evaluateTeam(ps) : null;
}

export function canDraw(game, count) {
  return count >= game.minPlayers && count <= game.maxPlayers;
}

/** Team sizes for n players: equal when n is even, otherwise one side gets the extra player. */
export const sizes = n => [Math.floor(n / 2), Math.ceil(n / 2)];

export function makeDraw(game, ids, byId, previous) {
  // Side A gets k players. With an even count the first player is fixed in A so each split
  // is only counted once; with an odd count A is the smaller side and anyone can be in it.
  const all = shuffle(ids), k = Math.floor(all.length / 2), even = all.length % 2 === 0;
  const fixed = even ? [all[0]] : [], pool = even ? all.slice(1) : all, need = k - fixed.length;
  const splits = [], cur = [];
  (function walk(i) {
    if (cur.length === need) {
      const a = [...fixed, ...cur], inA = new Set(a), b = all.filter(x => !inA.has(x));
      splits.push({ a, b, cost: game.balanceCost(evaluate(game, a, byId), evaluate(game, b, byId)) });
      return;
    }
    for (let j = i; j <= pool.length - (need - cur.length); j++) { cur.push(pool[j]); walk(j + 1); cur.pop(); }
  })(0);

  splits.sort((x, y) => x.cost - y.cost);
  const best = splits[0].cost;
  const fairest = splits.filter(s => s.cost <= best + Math.max(game.fairnessSlack ?? 4, best * 0.6)).slice(0, 10);

  // avoid repeating the previous draw when there is a choice
  const key = list => [...list].sort().join();
  const prev = previous && Array.isArray(previous.a) ? [key(previous.a), key(previous.b)] : [];
  let choice = pick(fairest);
  for (let t = 0; t < 8 && fairest.length > 1 && prev.includes(key(choice.a)); t++) choice = pick(fairest);

  let { a, b } = choice;
  if (Math.random() < 0.5) [a, b] = [b, a];
  const names = previous && previous.na
    ? { na: previous.na, nb: previous.nb, naAr: previous.naAr || '', nbAr: previous.nbAr || '' }
    : newTeamNames(game);
  return { a, b, ...names, ts: Date.now() };
}

/** Fairness as a percentage, from the two sides' power. */
export const fairness = (ea, eb) => Math.max(0, 100 - Math.round(Math.abs(ea.power - eb.power) / Math.max(ea.power, eb.power, 1) * 100));
