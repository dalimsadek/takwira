// Starting roster: players listed in data/<game>-roster.json, with preset photos from photos/.
// The app never adds them by itself; it offers a button once it knows they are missing.
import { normalize } from './store.js';
import { setBanter } from './lang.js';

const cache = {};

export async function loadRoster(game) {
  if (!game.roster) return [];
  if (!cache[game.id]) {
    cache[game.id] = fetch(game.roster)
      .then(r => r.ok ? r.json() : [])
      .then(list => Array.isArray(list) ? list.filter(x => x && x.id && x.name) : [])
      .catch(() => []);
  }
  return cache[game.id];
}

const rosterDocId = entry => 'r-' + String(entry.id).replace(/[^\w\-]/g, '').slice(0, 60);

export function missing(roster, store) {
  return roster.filter(entry => !store.byId.has(rosterDocId(entry)));
}

export async function addFromRoster(game, store, entries) {
  for (const entry of entries) {
    const p = normalize(game, { ...entry, on: true, fromRoster: true, ts: Date.now() }, rosterDocId(entry));
    setBanter(game, p, { others: store.players });
    if (entry.nick) { p.nick = entry.nick; p.nickAr = entry.nickAr || ''; }
    if (entry.roast) { p.roast = entry.roast; p.roastAr = entry.roastAr || ''; }
    await store.savePlayer(p);
  }
}
