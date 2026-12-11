// Player cards: small card in the squad grid, big FIFA-style card in the dialog.
import { esc } from '../core/util.js';
import { face, badge, avatar3dSrc } from '../core/photos.js';
import { T } from './text.js';
import { nickOf, roastOf, SHOW_BANTER } from '../core/lang.js';

export const tier = ovr => ovr >= 75 ? 'gold' : ovr >= 62 ? 'silver' : 'bronze';

export function miniCard(p, game, readOnly) {
  const o = game.overall(p), a3 = avatar3dSrc(p) ? ' a3' : '';
  return `<div class="mcw${p.on ? '' : ' off'}">
    <div class="mcbox ${tier(o)}"><button type="button" class="mc tilt ${tier(o)}" data-open="${esc(p.id)}" aria-label="${esc(T.cardOpen(p.name))}">
      <span class="mo"><b>${o}</b><small>${esc(game.position(p))}</small></span>
      ${p.sample ? `<span class="smp">${T.sample}</span>` : ''}
      <span class="fc${a3}">${face(p)}</span>
      <span class="mn">${esc(p.name)}</span>
      ${nickOf(p) ? `<span class="mk">${esc(nickOf(p))}</span>` : ''}
      <span class="ms">${game.stats.map(s => `<span>${s.short} <b>${p[s.key]}</b></span>`).join('')}</span>
      <span class="shine"></span>
    </button></div>
    <label class="play"><input type="checkbox" data-on="${esc(p.id)}" ${p.on ? 'checked' : ''} ${readOnly ? 'disabled' : ''}> ${T.playing}</label>
  </div>`;
}

export function bigCard(p, game, readOnly) {
  const o = game.overall(p), b = badge(p), a3 = avatar3dSrc(p) ? ' a3' : '';
  return `<button class="btn sm x" type="button" data-close>${T.close}</button>
  <div class="bigbox ${tier(o)}"><div class="big tilt ${tier(o)}">
    <div class="lo"><b>${o}</b><span>${esc(game.position(p))}</span>${b ? `<span class="av">${b}</span>` : ''}</div>
    <div class="ph${a3}">${face(p)}</div>
    <div class="nm"><h3>${esc(p.name)}</h3>${nickOf(p) ? `<div class="nk">«${esc(nickOf(p))}»</div>` : ''}${roastOf(p) ? `<div class="ro">${esc(roastOf(p))}</div>` : ''}</div>
    <div class="st">${game.stats.map(s => `<div><b>${p[s.key]}</b><span>${s.short}</span></div>`).join('')}</div>
    <span class="shine"></span>
  </div></div>
  ${readOnly ? '' : `<div class="row cardacts">
    ${SHOW_BANTER ? `<button class="btn sm" type="button" data-act="renick">${T.newNick}</button>` : ''}
    <button class="btn sm" type="button" data-act="reav">${T.newAvatar}</button>
    <button class="btn sm" type="button" data-act="edit">${T.edit}</button></div>`}`;
}
