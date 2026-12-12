// Player profile (football): his badges, record, notes match by match (chart + table), best match, best partner,
// and, on his own profile, the anonymous comments his friends left him. Also the "new badge!" pop-up.
import { $, esc } from '../core/util.js';
import { face } from '../core/photos.js';
import { fmt, level } from '../core/level.js';
import { badgesOf } from '../core/badges.js';
import { T } from './text.js';
import { tr } from '../core/lang.js';

const niceDate = d => { if (!d) return ''; const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };

/** Notes match by match: one gold line, 0–10 scale, a dashed line at his average, hover/focus tooltip per match. */
function chart(hist, avg) {
  if (!hist.length) return `<p class="mnote">${esc(T.pfNoNotes)}</p>`;
  const W = 560, H = 210, L = 34, R = 18, Tp = 16, Bt = 30;
  const x = i => hist.length === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (hist.length - 1);
  const y = v => Tp + (10 - v) / 10 * (H - Tp - Bt);
  const grid = [0, 5, 10].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="g"/><text x="${L - 8}" y="${y(v) + 4}" class="ax" text-anchor="end">${v}</text>`).join('');
  const pts = hist.map((h, i) => `${x(i)},${y(h.avg)}`).join(' ');
  const last = hist[hist.length - 1], li = hist.length - 1;
  return `<div class="pf-chart" role="img" aria-label="${esc(T.pfChartAria(hist.map(h => `${T.mName(h.n)} ${fmt(h.avg)}`).join(', ')))}">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
      ${grid}
      <line x1="${L}" x2="${W - R}" y1="${y(avg)}" y2="${y(avg)}" class="avg"/>
      <text x="${L + 6}" y="${avg > 8.5 ? y(avg) + 16 : y(avg) - 6}" class="ax" text-anchor="start">${esc(T.pfAvg)} ${fmt(avg)}</text>
      ${hist.length > 1 ? `<polyline points="${pts}" class="ln"/>` : ''}
      ${hist.map((h, i) => `<text x="${x(i)}" y="${H - 8}" class="ax" text-anchor="middle">M${h.n}</text>`).join('')}
      ${hist.map((h, i) => `<circle cx="${x(i)}" cy="${y(h.avg)}" r="5.5" class="dot${h.motm ? ' star' : ''}"/>`).join('')}
      <text x="${x(li)}" y="${y(last.avg) - 12}" class="lbl" text-anchor="${hist.length > 1 ? 'end' : 'middle'}">${fmt(last.avg)}</text>
      ${hist.map((h, i) => `<circle cx="${x(i)}" cy="${y(h.avg)}" r="16" class="hit" tabindex="0" data-tip="${esc(`${T.mName(h.n)} · ${niceDate(h.date)}|${fmt(h.avg)} · #${h.pos}/${h.of}${h.motm ? ' · 🏆' : ''}${h.gk ? ' · 🧤' : ''}${h.def ? ' · 🛡️' : ''}`)}"/>`).join('')}
    </svg><div class="tip" hidden></div></div>`;
}

export function profileHtml(p, game, { matches, inbox, mine, byId }) {
  const s = p.ps || { n: 0, motm: 0, gk: 0, def: 0, w: 0, hist: [], seen: [], all: [] };
  const hist = s.hist || [], badges = badgesOf(s), name = id => byId.get(id)?.name || '?';
  const best = hist.slice().sort((a, b) => b.avg - a.avg)[0];
  // best partner: the teammate with whom his own note is highest (needs 2+ matches to mean something)
  let duo = null;
  if (hist.length >= 2) {
    const by = new Map();
    for (const h of hist) for (const m of h.mates) { const e = by.get(m) || { sum: 0, n: 0 }; e.sum += h.avg; e.n++; by.set(m, e); }
    for (const [id, e] of by) { const v = e.sum / e.n; if (!duo || v > duo.v || (v === duo.v && e.n > duo.n)) duo = { id, v, n: e.n }; }
  }
  const tile = (v, l) => `<div><b>${v}</b><span>${esc(l)}</span></div>`;
  const myComments = mine ? inbox.slice().sort((a, b) => (matches.find(m => m.id === b.mid)?.n || 0) - (matches.find(m => m.id === a.mid)?.n || 0)) : [];
  return `<div class="dl pf">
    <div class="row" style="justify-content:flex-end"><button class="btn ghost sm" type="button" data-close>${T.close}</button></div>
    <header class="pf-h">
      <span class="fc">${face(p)}</span>
      <div><h2>${esc(p.name)}</h2>
        <span class="pf-lv">${esc(game.position(p))} · ${p.peer != null ? '★ ' : ''}<b>${fmt(level(p, game))}</b>${p.peer != null ? ` <small>${esc(T.peerTip(s.n))}</small>` : ''}</span></div>
    </header>
    ${badges.length ? `<div class="pf-badges">${badges.map((b, i) => `<span class="bdg" style="--i:${i}" title="${esc(tr(b.why))}"><i>${b.icon}</i><b>${esc(tr(b.name))}</b><small>${esc(tr(b.why))}</small></span>`).join('')}</div>` : `<p class="mnote">${esc(T.pfNoBadges)}</p>`}
    <div class="pf-tiles">${tile(s.n, T.recMatches)}${tile(s.peer != null ? fmt(s.peer) : '–', T.recNote)}${tile(s.motm, '🏆 ' + T.recMotm)}${tile(s.gk, '🧤 ' + T.recGk)}${tile(s.def, '🛡️ ' + T.recDef)}${tile(s.w, '👀 ' + T.mWatchers)}</div>
    <section><h3>${T.pfNotes}</h3>${chart(hist, s.peer ?? 0)}</section>
    ${best || duo ? `<div class="pf-facts">
      ${best ? `<div><span>⭐ ${T.pfBest}</span><b>${esc(T.mName(best.n))} · ${fmt(best.avg)}</b><small>#${best.pos}/${best.of}</small></div>` : ''}
      ${duo ? `<div><span>🤝 ${T.pfDuo}</span><b>${esc(name(duo.id))} · ${fmt(duo.v)}</b><small>${esc(T.pfDuoHelp(duo.n))}</small></div>` : ''}</div>` : ''}
    ${hist.length ? `<table class="pf-tab"><thead><tr><th>${T.pfMatch}</th><th>${T.pfRank}</th><th>${T.recNote}</th><th></th></tr></thead><tbody>
      ${hist.slice().reverse().map(h => `<tr><td><span class="kit ${h.side}"></span> ${esc(T.mName(h.n))} <small>${esc(niceDate(h.date))}</small></td><td>#${h.pos}/${h.of}</td><td><b>${fmt(h.avg)}</b></td><td>${h.motm ? '🏆' : ''}${h.gk ? '🧤' : ''}${h.def ? '🛡️' : ''}</td></tr>`).join('')}
    </tbody></table>` : ''}
    ${mine ? `<section class="pf-cm"><h3>💬 ${T.pfComments}</h3>${myComments.length
      ? `<ul>${myComments.map(c => `<li><small>${esc(T.mName(matches.find(m => m.id === c.mid)?.n || '?'))}</small><p dir="auto">${esc(c.text)}</p></li>`).join('')}</ul>`
      : `<p class="mnote">${esc(T.pfNoComments)}</p>`}<p class="mnote">${esc(T.pfCommentsHelp)}</p></section>` : ''}
  </div>`;
}

/** Tooltip for the chart points (pointer and keyboard). */
export function wireChartTips(root) {
  const show = el => {
    const box = el.closest('.pf-chart'), tip = box?.querySelector('.tip'); if (!tip) return;
    const [a, b] = el.dataset.tip.split('|');
    tip.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`; tip.hidden = false;
    const r = el.getBoundingClientRect(), br = box.getBoundingClientRect();
    tip.style.left = Math.min(Math.max(r.left + r.width / 2 - br.left, 70), br.width - 70) + 'px';
    tip.style.top = (r.top - br.top - 8) + 'px';
  };
  const hide = el => { const tip = el.closest('.pf-chart')?.querySelector('.tip'); if (tip) tip.hidden = true; };
  root.addEventListener('pointerover', e => { const h = e.target.closest?.('.hit'); if (h) show(h); });
  root.addEventListener('pointerout', e => { const h = e.target.closest?.('.hit'); if (h) hide(h); });
  root.addEventListener('focusin', e => { const h = e.target.closest?.('.hit'); if (h) show(h); });
  root.addEventListener('focusout', e => { const h = e.target.closest?.('.hit'); if (h) hide(h); });
}

/* ---------- "new badge!" pop-up for the logged-in player ---------- */
const seenKey = u => 'kora.badges.' + u;
/** Badges he has that this device has not celebrated yet. */
export function newBadges(username, player) {
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(seenKey(username)) || '[]') || []; } catch (e) { seen = []; }
  return badgesOf(player?.ps).filter(b => !seen.includes(b.id));
}
/** Remember the badges he has now (called once he has closed the pop-up). */
export function markBadges(username, player) {
  try { localStorage.setItem(seenKey(username), JSON.stringify(badgesOf(player?.ps).map(b => b.id))); } catch (e) { /* ignore */ }
}

export function playBadges(list, onDone) {
  if (!list.length || $('.bpop')) return;
  const el = document.createElement('div');
  el.className = 'bpop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.bNew);
  el.innerHTML = `<div class="bp-in">
    <div class="bp-rays"></div>
    <span class="bp-tag">${esc(list.length > 1 ? T.bNewN(list.length) : T.bNew)}</span>
    <div class="bp-row">${list.map((b, i) => `<div class="bp-b" style="--i:${i}"><i>${b.icon}</i><b>${esc(tr(b.name))}</b><small>${esc(tr(b.why))}</small></div>`).join('')}</div>
    <button class="btn pri" type="button">${esc(T.bGo)}</button></div>`;
  document.body.appendChild(el);
  const close = () => { onDone?.(); el.classList.add('out'); setTimeout(() => el.remove(), 300); };
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('button')) close(); });
  el.querySelector('button').focus();
}
