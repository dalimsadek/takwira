// Billard (singles or doubles). Each side's strongest breaker opens; aim weighs the most.
import { avg, sum } from '../../core/util.js';
import { token, spread } from '../../ui/board.js';
import { makeNames } from './names.js';
import { billiardsScene } from './scene3d.js';

const position = p => {
  const m = Math.max(p.aim, p.power, p.safety);
  return p.aim === m ? 'AIM' : p.power === m ? 'PWR' : 'SAFE';
};
const overall = p => Math.round(p.aim * 0.5 + p.power * 0.2 + p.safety * 0.3);

function evaluateTeam(ps) {
  const breaker = ps.reduce((b, p) => p.power > b.power ? p : b, ps[0]);
  const rest = ps.filter(p => p !== breaker).sort((x, y) => overall(y) - overall(x));
  const roles = { [breaker.id]: 'BREAK' };
  rest.forEach(p => roles[p.id] = position(p) === 'SAFE' ? 'SAFE' : 'SHOT');
  const aim = sum(ps, p => p.aim), safety = sum(ps, p => p.safety), power = sum(ps, p => p.power);
  return {
    size: ps.length,
    power: sum(ps, overall) + breaker.power * 0.3,
    ovr: Math.round(sum(ps, overall) / ps.length),
    roles,
    order: [breaker.id, ...rest.map(p => p.id)],
    bars: [['AIM', avg(aim, ps.length)], ['PWR', avg(power, ps.length)], ['SAFE', avg(safety, ps.length)]],
    aim, safety, breakPower: breaker.power,
  };
}

const balanceCost = (a, b) =>
  Math.abs(a.power - b.power) + 0.4 * Math.abs(a.aim - b.aim) + 0.3 * Math.abs(a.safety - b.safety) + 0.2 * Math.abs(a.breakPower - b.breakPower);

/* ---- board: a pool table, side A at the left cushion (bottom when upright), B at the right ---- */
const rack = (cx, cy, r, vertical) => {
  const colours = ['#f6c90e', '#1f4fd8', '#d61f35', '#6a2c91', '#f37021', '#0f7b3a', '#7a1f1f', '#111', '#f6c90e', '#1f4fd8'];
  let s = '', k = 0;
  for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) {
    const a = row * r * 1.75, b = (i - row / 2) * r * 2.05;
    s += `<circle cx="${(vertical ? cx + b : cx + a).toFixed(1)}" cy="${(vertical ? cy - a : cy + b).toFixed(1)}" r="${r}" fill="${colours[k++]}"/>`;
  }
  return s;
};
const pockets = (w, h) => [[3, 3], [w / 2, 2], [w - 3, 3], [3, h - 3], [w / 2, h - 2], [w - 3, h - 3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#0b0b0b"/>`).join('');
const LANDSCAPE = `<svg class="mk" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">${pockets(200, 100)}<path d="M50 6v88" stroke="rgba(255,255,255,.35)" stroke-width=".5"/><circle cx="50" cy="50" r="2.2" fill="#fff"/>${rack(140, 50, 2.6, false)}</svg>`;
const PORTRAIT = `<svg class="mk" viewBox="0 0 100 160" preserveAspectRatio="none" aria-hidden="true">${pockets(160, 100).replace(/cx="([\d.]+)" cy="([\d.]+)"/g, (m, x, y) => `cx="${y}" cy="${x}"`)}<path d="M6 120h88" stroke="rgba(255,255,255,.35)" stroke-width=".5"/><circle cx="50" cy="120" r="2.2" fill="#fff"/>${rack(50, 48, 2.6, true)}</svg>`;

function renderBoard(ea, eb, { byId, portrait }) {
  let html = '';
  for (const [ev, side] of [[ea, 'a'], [eb, 'b']]) {
    ev.order.forEach((id, i) => {
      const p = byId.get(id), along = side === 'a' ? 16 : 84, across = spread(i, ev.order.length);
      html += token(p, {
        side, role: ev.roles[id], ovr: overall(p),
        x: portrait ? across : along, y: portrait ? 100 - along : across,
        delay: i * 90 + (side === 'b' ? 45 : 0),
      });
    });
  }
  return html;
}

export default {
  id: 'billiards',
  name: 'Billard',
  emoji: '🎱',
  icon: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><circle cx="12" cy="11" r="4.5" fill="#fff"/><text x="12" y="13.6" font-size="6.5" font-weight="700" text-anchor="middle" fill="#111" font-family="Arial">8</text></svg>',
  // Text shown to people: plain string, or { lat, ar } for both scripts
  label: { lat: 'Billard', ar: 'بيار' },
  drawTitle: { lat: 'Partie lyoum', ar: 'بارتي اليوم' },
  note: {
    lat: 'El notes mel 1 lel 99. El tir (aim) yehsab akther, ba3d el safety w el break. Kol équipe tebda b a9wa wa7ed fel break. Cochi 2 joueurs l simple walla 4 l double.',
    ar: 'النوط من 1 للـ99. التير يحسب أكثر، وبعد السيفتي والبريك. كل إكيب تبدا بأقوى واحد في البريك. اختار 2 لاعبين للسامبل ولا 4 للدوبل.',
  },
  stats: [
    { key: 'aim', short: 'AIM', label: { lat: 'Tir (aim)', ar: 'التير' } },
    { key: 'power', short: 'PWR', label: { lat: 'Break', ar: 'البريك' } },
    { key: 'safety', short: 'SAFE', label: { lat: 'Safety', ar: 'السيفتي' } },
  ],
  storage: { players: 'games/billiards/players', draw: 'games/billiards/state/draw', local: 'kora-team-draw.billiards.v1' },
  roster: 'data/billiards-roster.json',
  styles: 'js/games/billiards/billiards.css',
  // The squad of this game can take players from the football squad (same friends).
  shareFrom: 'football',
  minPlayers: 2,
  maxPlayers: 8,
  fairnessSlack: 3,
  sideNames: [{ lat: 'Équipe 7amra', ar: 'الإكيب الحمرا' }, { lat: 'Équipe zar9a', ar: 'الإكيب الزرقا' }],
  position, overall, evaluateTeam, balanceCost,
  names: makeNames(position, overall),
  scene3d: billiardsScene,   // 3D board
  // 2D fallback board
  board: { className: 'billiards', markings: portrait => portrait ? PORTRAIT : LANDSCAPE, render: renderBoard },
  samples: [
    { name: 'Aziz', aim: 78, power: 60, safety: 55 }, { name: 'Yassine', aim: 52, power: 82, safety: 40 },
    { name: 'Hamza', aim: 66, power: 50, safety: 79 }, { name: 'Skander', aim: 45, power: 58, safety: 48 },
  ],
};
