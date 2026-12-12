// Player cards: small card in the squad grid, big FIFA-style card in the dialog.
// All numbers are shown out of 10. The big number is the friends' rating once there is one.
import { esc } from '../core/util.js';
import { face, badge, avatar3dSrc } from '../core/photos.js';
import { T } from './text.js';
import { nickOf, roastOf, SHOW_BANTER } from '../core/lang.js';
import { level, level99, fmt, ten } from '../core/level.js';
import { badgesOf } from '../core/badges.js';
import { tr } from '../core/lang.js';

export const tier = ovr => ovr >= 75 ? 'gold' : ovr >= 62 ? 'silver' : 'bronze';

const peerTag = p => p.peer != null ? `<span class="peer" title="${esc(T.peerTip(p.ps?.n || 0))}">★</span>` : '';

export function miniCard(p, game, readOnly) {
  const o = level99(p, game), a3 = avatar3dSrc(p) ? ' a3' : '';
  return `<div class="mcw${p.on ? '' : ' off'}">
    <div class="mcbox ${tier(o)}"><button type="button" class="mc tilt ${tier(o)}" data-open="${esc(p.id)}" aria-label="${esc(T.cardOpen(p.name))}">
      <span class="mo"><b>${fmt(level(p, game))}</b><small>${esc(game.position(p))}</small>${peerTag(p)}</span>
      ${p.ps ? `<span class="mbdg">${badgesOf(p.ps).slice(0, 3).map(b => b.icon).join('')}</span>` : ''}
      ${p.sample ? `<span class="smp">${T.sample}</span>` : ''}
      <span class="fc${a3}">${face(p)}</span>
      <span class="mn">${esc(p.name)}</span>
      ${nickOf(p) ? `<span class="mk">${esc(nickOf(p))}</span>` : ''}
      <span class="ms">${game.stats.map(s => `<span>${s.short} <b>${ten(p[s.key])}</b></span>`).join('')}</span>
      <span class="shine"></span>
    </button></div>
    <label class="play"><input type="checkbox" data-on="${esc(p.id)}" ${p.on ? 'checked' : ''} ${readOnly ? 'disabled' : ''}> ${T.playing}</label>
  </div>`;
}

/** His record over the real matches, under the big card. */
function record(p) {
  const s = p.ps;
  if (!s || (!s.n && !s.w)) return '';
  const cell = (v, l) => `<div><b>${v}</b><span>${esc(l)}</span></div>`;
  const bs = badgesOf(s);
  return `<div class="rec">${cell(s.n, T.recMatches)}${cell(s.peer != null ? fmt(s.peer) : '–', T.recNote)}${cell(s.motm, T.recMotm)}${cell(s.gk, T.recGk)}${cell(s.def, T.recDef)}</div>
    ${bs.length ? `<div class="cbdg">${bs.map(b => `<span title="${esc(tr(b.name))}: ${esc(tr(b.why))}">${b.icon}</span>`).join('')}</div>` : ''}
    <div class="row cardacts"><button class="btn sm" type="button" data-act="profile">📈 ${T.pfOpen}</button></div>`;
}

export function bigCard(p, game, readOnly) {
  const o = level99(p, game), b = badge(p), a3 = avatar3dSrc(p) ? ' a3' : '';
  return `<button class="btn sm x" type="button" data-close>${T.close}</button>
  <div class="bigbox ${tier(o)}"><div class="big tilt ${tier(o)}">
    <div class="lo"><b>${fmt(level(p, game))}</b><span>${esc(game.position(p))}</span>${b ? `<span class="av">${b}</span>` : ''}</div>
    <div class="ph${a3}">${face(p)}</div>
    <div class="nm"><h3>${esc(p.name)}</h3>${nickOf(p) ? `<div class="nk">«${esc(nickOf(p))}»</div>` : ''}${roastOf(p) ? `<div class="ro">${esc(roastOf(p))}</div>` : ''}</div>
    <div class="st">${game.stats.map(s => `<div><b>${ten(p[s.key])}</b><span>${s.short}</span></div>`).join('')}</div>
    <span class="shine"></span>
  </div></div>
  ${record(p)}
  ${readOnly ? '' : `<div class="row cardacts">
    ${SHOW_BANTER ? `<button class="btn sm" type="button" data-act="renick">${T.newNick}</button>` : ''}
    <button class="btn sm" type="button" data-act="reav">${T.newAvatar}</button>
    <button class="btn sm" type="button" data-act="edit">${T.edit}</button></div>`}`;
}
