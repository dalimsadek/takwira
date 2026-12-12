// Building blocks for the 2D boards and the panels around the board (team sheets, balance bars).
import { esc } from '../core/util.js';
import { face } from '../core/photos.js';
import { T } from './text.js';
import { nickOf } from '../core/lang.js';
import { level, fmt, ten } from '../core/level.js';

/** One player on a 2D board. x and y are percentages of the board box. side is 'a' (red) or 'b' (blue). */
export function token(p, { side, x, y, role, ovr, delay = 0 }) {
  return `<button type="button" class="tok ${side}" style="left:${x}%;top:${y}%;--d:${delay}ms" data-open="${esc(p.id)}" aria-label="${esc(p.name)}, ${esc(role)}">
    <span class="fc">${face(p)}</span><span class="tn">${esc(p.name)}</span><span class="tr">${esc(role)} · ${fmt(level(p, { overall: () => ovr }))}</span></button>`;
}

/** Spread n items evenly along 0–100. */
export const spread = (i, n) => (i + 1) / (n + 1) * 100;

export function sheet(ev, name, side, store, game, editable = false) {
  const ren = editable ? `<button type="button" class="ren" data-act="rename" data-side="${side}" title="${esc(T.renameTeam)}" aria-label="${esc(T.renameTeam)}">✎</button>` : '';
  return `<div class="sh"><span class="kit"></span><h2>${esc(name)}</h2>${ren}</div>
    <div class="meta"><span>OVR <b>${ten(ev.ovr)}</b></span><span>${T.players(ev.size)}</span></div>
    <ul class="roster">${ev.order.map(id => {
      const p = store.byId.get(id);
      return `<li><button type="button" data-open="${esc(id)}"><span class="fc">${face(p)}</span><span class="nm"><b>${esc(p.name)}</b>${nickOf(p) ? `<small>${esc(nickOf(p))}</small>` : ''}</span><span class="rl">${esc(ev.roles[id])} ${fmt(level(p, game))}</span></button></li>`;
    }).join('')}</ul>`;
}

export const sheetPlaceholder = name => `<div class="sh"><span class="kit"></span><h2>${esc(name)}</h2></div><span>${T.waiting}</span>`;

export function balance(ea, eb, fair, stale) {
  const rows = ea.bars.map(([label, x], i) => [label, x, eb.bars[i][1]]).concat([['OVR', ea.ovr, eb.ovr]]);
  return `<div class="bh"><span>${T.balance}</span><b>${fair}%</b></div>` +
    rows.map(([l, x, y]) => `<div class="br"><span class="v1">${ten(x)}</span><div class="bt l"><i style="width:${x}%"></i></div><span class="bl">${esc(l)}</span><div class="bt r"><i style="width:${y}%"></i></div><span>${ten(y)}</span></div>`).join('') +
    (stale ? `<div class="stale">${T.stale}</div>` : '');
}
