// Football (5-a-side). Each side gets its best keeper in goal, then defenders and attackers.
import { avg, sum } from '../../core/util.js';
import { token, spread } from '../../ui/board.js';
import { makeNames } from './names.js';
import { footballScene } from './scene3d.js';

const position = p => {
  const m = Math.max(p.gk, p.def, p.att);
  return p.att === m ? 'ATT' : p.def === m ? 'DEF' : 'GK';
};
const overall = p => {
  const s = [p.gk, p.def, p.att].sort((a, b) => b - a);
  return Math.round(s[0] * 0.6 + s[1] * 0.25 + s[2] * 0.15);
};

/** Best keeper in goal; of the rest, those better at defending than attacking defend. */
function evaluateTeam(ps) {
  let keeper = ps[0];
  const keeperScore = p => p.gk - (p.def + p.att) / 4;
  for (const p of ps) if (keeperScore(p) > keeperScore(keeper)) keeper = p;
  const field = ps.filter(p => p !== keeper).sort((x, y) => (y.def - y.att) - (x.def - x.att));
  // Formation: half the outfield defends, rounded up (4 → 2-2, 3 → 2-1, 2 → 1-1).
  const nd = Math.ceil(field.length / 2), D = field.slice(0, nd), A = field.slice(nd);
  const def = sum(D, p => p.def), att = sum(A, p => p.att), roles = {};
  roles[keeper.id] = 'GK'; D.forEach(p => roles[p.id] = 'DEF'); A.forEach(p => roles[p.id] = 'ATT');
  return {
    size: ps.length,
    power: keeper.gk + def + att,
    ovr: Math.round(sum(ps, overall) / ps.length),
    roles,
    order: [keeper.id, ...D.map(p => p.id), ...A.map(p => p.id)],
    lines: [[keeper.id], D.map(p => p.id), A.map(p => p.id)],
    bars: [['GK', keeper.gk], ['DEF', avg(def, D.length)], ['ATT', avg(att, A.length)]],
    gk: keeper.gk, def, att,
  };
}

const balanceCost = (a, b) =>
  Math.abs(a.power - b.power) + 0.6 * Math.abs(a.gk - b.gk) + 0.35 * Math.abs(a.def - b.def) + 0.35 * Math.abs(a.att - b.att);

/* ---- board: a pitch, team A on the left (bottom when upright), team B on the right ---- */
const LANDSCAPE = `<svg class="mk" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="rgba(255,255,255,.75)" stroke-width=".6"><rect x="4" y="4" width="152" height="92"/><path d="M80 4v92"/><circle cx="80" cy="50" r="11"/><rect x="4" y="28" width="18" height="44"/><rect x="138" y="28" width="18" height="44"/><rect x="4" y="40" width="6" height="20"/><rect x="150" y="40" width="6" height="20"/><rect x="1.5" y="44" width="2.5" height="12"/><rect x="156" y="44" width="2.5" height="12"/></g><circle cx="80" cy="50" r="1" fill="rgba(255,255,255,.8)"/></svg>`;
const PORTRAIT = `<svg class="mk" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="rgba(255,255,255,.75)" stroke-width=".6"><rect x="4" y="4" width="92" height="132"/><path d="M4 70h92"/><circle cx="50" cy="70" r="11"/><rect x="26" y="4" width="48" height="18"/><rect x="26" y="118" width="48" height="18"/><rect x="38" y="4" width="24" height="6"/><rect x="38" y="130" width="24" height="6"/></g><circle cx="50" cy="70" r="1" fill="rgba(255,255,255,.8)"/></svg>`;

function renderBoard(ea, eb, { byId, portrait }) {
  const depth = [7, 24, 41]; // keeper, defenders, attackers (% from own goal line)
  let html = '';
  for (const [ev, side] of [[ea, 'a'], [eb, 'b']]) {
    ev.lines.forEach((line, li) => line.forEach((id, i) => {
      const p = byId.get(id);
      const along = depth[li], across = spread(i, line.length);
      const x = side === 'a' ? along : 100 - along;
      html += token(p, {
        side, role: ev.roles[id], ovr: overall(p),
        x: portrait ? across : x, y: portrait ? 100 - x : across,
        delay: (li * 3 + i) * 70 + (side === 'b' ? 40 : 0),
      });
    }));
  }
  return html;
}

export default {
  id: 'football',
  name: 'Football',
  emoji: '⚽',
  icon: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z" fill="currentColor"/></svg>',
  // Text shown to people: plain string, or { lat, ar } for both scripts
  label: { lat: 'Football', ar: 'كورة' },
  drawTitle: { lat: 'Match lyoum', ar: 'ماتش اليوم' },
  note: {
    lat: 'El notes 3la 10. Ba3d kol match, el note mta3 kol joueur ya3tihielou s7abou (★), w hiya elli tet7seb fel tirage. Kol équipe te5ou a7sen gardien 3andha fel cage, ba3d el défense w el attaque. El app tekhtar b el 7adh mel tirages el a3dlin.',
    ar: 'النوط على 10. بعد كل ماتش، النوط متاع كل لاعب يعطيهالو صحابو (★)، وهي اللي تتحسب في التيراج. كل إكيب تاخو أحسن ڨارديان عندها في الكاج، وبعد الديفونس والأتاك. الأبليكاسيون تختار بالحظ من التيراجات الأعدل.',
  },
  stats: [
    { key: 'gk', short: 'GK', label: { lat: 'Gardien', ar: 'ڨارديان' } },
    { key: 'def', short: 'DEF', label: { lat: 'Défense', ar: 'ديفونس' } },
    { key: 'att', short: 'ATT', label: { lat: 'Attaque', ar: 'أتاك' } },
  ],
  // Where data is saved. Keep these as they are: changing them hides the existing squad.
  storage: { players: 'players', draw: 'state/draw', local: 'kora-team-draw.v1' },
  roster: 'data/football-roster.json',
  styles: 'js/games/football/football.css',
  minPlayers: 2,
  maxPlayers: 20,
  sideNames: [{ lat: 'Équipe 7amra', ar: 'الإكيب الحمرا' }, { lat: 'Équipe zar9a', ar: 'الإكيب الزرقا' }],
  position, overall, evaluateTeam, balanceCost,
  names: makeNames(position, overall),
  scene3d: footballScene,   // 3D board
  board: { className: 'football', markings: portrait => portrait ? PORTRAIT : LANDSCAPE, render: renderBoard },   // 2D fallback
  samples: [
    { name: 'Aziz', gk: 30, def: 72, att: 81 }, { name: 'Yassine', gk: 84, def: 55, att: 40 },
    { name: 'Hamza', gk: 35, def: 80, att: 60 }, { name: 'Skander', gk: 28, def: 52, att: 86 },
    { name: 'Wassim', gk: 45, def: 66, att: 70 }, { name: 'Amine', gk: 76, def: 48, att: 52 },
    { name: 'Oussema', gk: 33, def: 74, att: 58 }, { name: 'Firas', gk: 25, def: 45, att: 78 },
    { name: 'Bilel', gk: 40, def: 62, att: 64 }, { name: 'Nidhal', gk: 50, def: 58, att: 49 },
  ],
};
