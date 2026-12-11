// Language: 'lat' = darja in Latin letters, 'ar' = darja in Arabic script.
// Every banter line is stored in both scripts (nick + nickAr, roast + roastAr, na + naAr…),
// so switching language never needs a new draw or new nicknames.

let lang = 'lat';
try { if (localStorage.getItem('kora.lang') === 'ar') lang = 'ar'; } catch (e) { /* ignore */ }

export const getLang = () => lang;
export function setLang(l) {
  lang = l === 'ar' ? 'ar' : 'lat';
  try { localStorage.setItem('kora.lang', lang); } catch (e) { /* ignore */ }
}

/** A text that may be bilingual: plain string, or { lat, ar }. */
export const tr = x => (x && typeof x === 'object') ? (x[lang] || x.lat || x.ar || '') : (x ?? '');

const both = (lat, ar) => lang === 'ar' ? (ar || lat || '') : (lat || ar || '');
// Player nicknames and roast lines. Off: the app shows plain names only (team names stay).
// Turn back on with true; the lines are still saved with each player.
export const SHOW_BANTER = false;
export const nickOf = p => SHOW_BANTER ? both(p.nick, p.nickAr) : '';
export const roastOf = p => SHOW_BANTER ? both(p.roast, p.roastAr) : '';
export const teamName = (d, side, fallback) => both(side === 'a' ? d.na : d.nb, side === 'a' ? d.naAr : d.nbAr) || fallback;

/** Give a player a fresh nickname and/or roast line, in both scripts. */
export function setBanter(game, p, { nick = true, roast = true, others = [] } = {}) {
  // Re-roll a few times so two friends in the same squad don't share a line.
  const fresh = (make, key) => {
    const used = new Set(others.filter(o => o && o.id !== p.id).map(o => o[key]));
    let v = make(p);
    for (let t = 0; t < 12 && used.has(v[0]); t++) v = make(p);
    return v;
  };
  if (nick) { const [a, b] = fresh(game.names.nick, 'nick'); p.nick = a; p.nickAr = b; }
  if (roast) { const [a, b] = fresh(game.names.roast, 'roast'); p.roast = a; p.roastAr = b; }
  return p;
}

/** Two team names, in both scripts, for a draw document. */
export function newTeamNames(game) {
  const [[na, naAr], [nb, nbAr]] = game.names.teams();
  return { na, naAr, nb, nbAr };
}
