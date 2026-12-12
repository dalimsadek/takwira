// "Matchet" screen: the real matches, the friends' votes after each one, and the results.
//   - admin: adds a match (who played in which team, who watched), fixes or erases votes, chooses who counts
//   - everyone who played or watched: rates each player out of 10 (never himself), picks best keeper and defender
//   - when every voter is done: man of the match reveal, match ranking, and the players' levels update
import { $, esc, toast, hash } from '../core/util.js';
import { face } from '../core/photos.js';
import { fmt } from '../core/level.js';
import { bigCard, tier } from './cards.js';
import { T } from './text.js';
import { tr, teamName } from '../core/lang.js';
import { SCORES, snap, results, votersOf, playersOf, targetsFor, cleanMatch } from '../core/matches.js';
import { profileHtml, wireChartTips } from './profile.js';
import { shareMatch } from './share.js';

const seenKey = mid => 'kora.seen.' + mid;
const wasSeen = mid => { try { return !!localStorage.getItem(seenKey(mid)); } catch (e) { return false; } };
const markSeen = mid => { try { localStorage.setItem(seenKey(mid), '1'); } catch (e) { /* ignore */ } };
const today = () => new Date().toISOString().slice(0, 10);
const niceDate = d => { if (!d) return ''; const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };
const word = v => T.evWords[v < 3 ? 0 : v < 5 ? 1 : v < 6.5 ? 2 : v < 8 ? 3 : v < 9.5 ? 4 : 5];

export function createMatchesUI({ getStore, getMatches, getGame, getMe }) {
  let selected = null, evalState = null, delArmed = 0, eraseArmed = '', admOpen = false;
  const view = $('#matchView'), dlg = $('#matchDlg');

  const P = id => getStore()?.byId.get(id) || { id, name: '?', av: hash(id) };
  const sideOf = (m, id) => m.a.includes(id) ? 'a' : m.b.includes(id) ? 'b' : 'w';
  const names = m => {
    const g = getGame();
    return { a: m.na || tr(g.sideNames[0]), b: m.nb || tr(g.sideNames[1]) };
  };
  const chip = (id, extra = '') => { const p = P(id); return `<button type="button" class="mchip" data-open="${esc(id)}"><span class="fc">${face(p)}</span><b>${esc(p.name)}</b>${extra}</button>`; };

  /* ---------- the screen ---------- */
  function render() {
    if (view.hidden) return;
    const ms = getMatches(), me = getMe();
    if (!ms || !ms.ready) { view.innerHTML = `<div class="blank"><p>${T.loading}</p></div>`; return; }
    if (selected && !ms.byId(selected)) selected = null;
    if (!selected && ms.matches.length) selected = ms.matches[0].id;
    const m = selected ? ms.byId(selected) : null;
    view.innerHTML = `
      <div class="mhead">
        <div><h1>${T.mTitle}</h1><p>${esc(T.mSub)}</p></div>
        ${me.admin ? `<button class="btn pri" type="button" data-m="new"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>${T.mNew}</button>` : ''}
      </div>
      ${ms.matches.length ? `<div class="mtabs" role="tablist">${ms.matches.map(x => {
        const r = results(x, ms.votes);
        return `<button type="button" role="tab" data-mid="${esc(x.id)}" aria-selected="${x.id === selected}">
          <b>${esc(T.mName(x.n))}</b><small>${esc(niceDate(x.date))}</small>
          <span class="dot ${r.complete ? 'ok' : ''}">${r.complete ? '★' : `${r.done.length}/${r.voters.length}`}</span></button>`;
      }).join('')}</div>` : `<div class="blank"><p>${esc(T.mNone)}</p></div>`}
      ${m ? detail(m, ms, me) : ''}
      ${leaderboard(ms)}`;
  }

  function detail(m, ms, me) {
    const r = results(m, ms.votes), nm = names(m);
    const plays = playersOf(m), mine = me.voter && r.voters.includes(me.voter) ? me.voter : null;
    const myVote = mine ? ms.voteOf(m.id, mine) : null;
    const pct = r.voters.length ? Math.round(r.done.length / r.voters.length * 100) : 0;
    const seen = r.complete && wasSeen(m.id);
    const score = id => { const row = r.rank.find(x => x.id === id); return seen && row ? `<i class="sc">${fmt(row.avg)}</i>` : ''; };

    let cta;
    if (!me.auth) cta = r.complete ? `<p class="mnote">${esc(T.mClosed)}</p>` : `<button class="btn pri big" type="button" data-m="eval">${T.mEvaluate}</button>`;
    else if (!mine) cta = `<p class="mnote">${esc(T.mNotVoter)}</p>`;
    else if (r.complete) cta = `<p class="mnote ok">${esc(T.mClosed)}</p>`;
    else if (myVote) cta = `<p class="mnote ok">${esc(T.mVoted)}</p><button class="btn sm" type="button" data-m="eval">${T.mChange}</button>`;
    else cta = `<button class="btn pri big pulse" type="button" data-m="eval">${T.mEvaluate}</button>`;

    return `<article class="mt">
      <header class="mt-h">
        <div><h2>${esc(T.mName(m.n))}</h2><span>${esc(niceDate(m.date))}</span></div>
        ${me.admin ? `<div class="row"><button class="btn sm" type="button" data-m="compo">${T.mEditCompo}</button><button class="btn sm ghost danger" type="button" data-m="del">${delArmed ? T.mDeleteAgain : T.mDelete}</button></div>` : ''}
      </header>
      <div class="mt-teams">
        <div class="mt-team a"><h3>${esc(nm.a)}</h3><div class="mt-list">${m.a.map(id => chip(id, score(id))).join('')}</div></div>
        <div class="mt-vs">VS</div>
        <div class="mt-team b"><h3>${esc(nm.b)}</h3><div class="mt-list">${m.b.map(id => chip(id, score(id))).join('')}</div></div>
      </div>
      <div class="mt-watch"><span>${T.mWatchers}</span>${m.w.length ? m.w.map(id => chip(id)).join('') : `<em>${T.mNobody}</em>`}</div>

      <div class="mt-act">
        <div class="mt-me">${cta}</div>
        <div class="mt-prog">
          <div class="bar"><i style="width:${pct}%"></i></div>
          <div class="mt-pl"><b>${esc(T.mProgress(r.done.length, r.voters.length))}</b>
            ${r.waiting.length && !r.complete ? `<span>${T.mWaitingFor}: ${r.waiting.map(id => esc(P(id).name)).join(', ')}</span>` : ''}</div>
          <div class="mt-faces">${r.voters.map(id => `<span class="vf${r.done.includes(id) ? ' done' : ''}" title="${esc(P(id).name)}"><span class="fc">${face(P(id))}</span></span>`).join('')}</div>
        </div>
        <button type="button" class="motm${r.complete ? (seen ? '' : ' ready') : ''}" data-m="motm" ${r.complete ? '' : 'disabled'}>
          <span class="tro">🏆</span><b>${T.mMotm}</b>
          <small>${r.complete ? (r.motm ? esc(seen ? `${P(r.motm.id).name} · ${fmt(r.motm.avg)}` : '?') : '') : esc(T.mMotmWait(r.done.length, r.voters.length))}</small>
        </button>
      </div>
      ${seen ? ranking(m, r, nm) : ''}
      ${me.admin ? adminPanel(m, r, ms) : ''}
    </article>`;
  }

  function ranking(m, r, nm) {
    const award = (id, cls, icon, label, votes) => `<span class="aw ${cls}">${icon} ${esc(label)}${votes ? ` · ${esc(T.mVotes(votes))}` : ''}</span>`;
    const me = getMe(), inbox = me.auth ? getMatches().inbox.filter(x => x.mid === m.id) : [];
    const mine = me.auth && me.voter && votersOf(m).concat(playersOf(m)).includes(me.voter);
    return `<section class="mrank"><div class="mrank-h"><h3>${T.mRank}</h3><button class="btn sm" type="button" data-m="share">📤 ${T.shareBtn}</button></div>
      ${mine && playersOf(m).includes(me.voter) ? `<div class="mycm"><b>💬 ${esc(T.mMyComments(inbox.length))}</b>${inbox.length ? `<ul>${inbox.map(x => `<li dir="auto">${esc(x.text)}</li>`).join('')}</ul>` : ''}<small>${esc(T.pfCommentsHelp)}</small></div>` : ''}
      <div class="awards">
        ${r.motm ? `<div class="award motm-a">${chip(r.motm.id)}<span>🏆 ${T.mMotm} · <b>${fmt(r.motm.avg)}</b></span></div>` : ''}
        ${r.gk ? `<div class="award">${chip(r.gk.id)}<span>🧤 ${T.mBestGk} · ${esc(T.mVotes(r.gk.votes))}</span></div>` : ''}
        ${r.def ? `<div class="award">${chip(r.def.id)}<span>🛡️ ${T.mBestDef} · ${esc(T.mVotes(r.def.votes))}</span></div>` : ''}
      </div>
      <ol class="rk">${r.rank.map(row => {
        const p = P(row.id), side = sideOf(m, row.id);
        return `<li class="${row.pos <= 3 ? 'top' + row.pos : ''}"><span class="pos">${row.pos}</span>
          <button type="button" class="rk-p" data-prof="${esc(row.id)}"><span class="fc">${face(p)}</span><b>${esc(p.name)}</b><span class="kit ${side}" title="${esc(nm[side] || '')}"></span></button>
          <span class="rk-aw">${r.motm && r.motm.id === row.id ? '🏆' : ''}${r.gk && r.gk.id === row.id ? '🧤' : ''}${r.def && r.def.id === row.id ? '🛡️' : ''}</span>
          <span class="rk-bar"><i style="width:${row.avg * 10}%"></i></span>
          <b class="rk-v">${fmt(row.avg)}</b></li>`;
      }).join('')}</ol></section>`;
  }

  function adminPanel(m, r, ms) {
    const all = [...new Set([...m.a, ...m.b, ...m.w])];
    return `<details class="madm"${admOpen ? ' open' : ''}><summary>⚙️ ${T.mAdmin} · ${T.mVoters} (${r.voters.length})</summary><ul>${all.map(id => {
      const counts = !m.excluded.includes(id), v = ms.voteOf(m.id, id), side = sideOf(m, id);
      const st = !counts ? T.mStOut : v ? T.mStVoted + (v.fixed ? ` · ${T.mFixed}` : '') : T.mStWait;
      return `<li><span class="kit ${side}"></span><span class="fc">${face(P(id))}</span><b>${esc(P(id).name)}</b><span class="st ${v ? 'ok' : ''}">${esc(st)}</span>
        <label class="cnt"><input type="checkbox" data-count="${esc(id)}" ${counts ? 'checked' : ''}> ${T.mCounts}</label>
        <button class="btn sm" type="button" data-m="fix" data-by="${esc(id)}" ${counts ? '' : 'disabled'}>${T.mFix}</button>
        ${v ? `<button class="btn sm ghost danger" type="button" data-m="erase" data-by="${esc(id)}">${eraseArmed === id ? T.mEraseAgain : T.mErase}</button>` : ''}</li>`;
    }).join('')}</ul></details>`;
  }

  function leaderboard(ms) {
    const store = getStore(); if (!store) return '';
    // no spoilers: the overall table waits until this device has watched every man-of-the-match reveal
    const hidden = ms.matches.filter(m => results(m, ms.votes).complete && !wasSeen(m.id));
    if (hidden.length) return `<section class="lb"><h2>${T.lbTitle}</h2><p class="mnote">🏆 ${esc(T.lbLocked(hidden.map(m => T.mName(m.n)).join(', ')))}</p></section>`;
    const list = store.players.filter(p => p.ps && p.ps.n).sort((x, y) => y.peer - x.peer || y.ps.n - x.ps.n);
    return `<section class="lb"><h2>${T.lbTitle}</h2>${list.length ? `<ol>${list.map((p, i) => `<li>
        <span class="pos">${i + 1}</span>
        <button type="button" class="rk-p" data-prof="${esc(p.id)}"><span class="fc">${face(p)}</span><b>${esc(p.name)}</b></button>
        <span class="lb-s">${p.ps.motm ? `🏆${p.ps.motm > 1 ? '×' + p.ps.motm : ''}` : ''}${p.ps.gk ? ` 🧤${p.ps.gk > 1 ? '×' + p.ps.gk : ''}` : ''}${p.ps.def ? ` 🛡️${p.ps.def > 1 ? '×' + p.ps.def : ''}` : ''}</span>
        <span class="lb-m">${p.ps.n} ${T.lbMatches}</span>
        <b class="rk-v ${tier(Math.round(p.peer * 10))}">${fmt(p.peer)}</b></li>`).join('')}</ol>` : `<p class="mnote">${esc(T.lbEmpty)}</p>`}</section>`;
  }

  /* ---------- admin: add or change a match ---------- */
  function openSetup(mid) {
    const ms = getMatches(), store = getStore(), game = getGame();
    const m = mid ? ms.byId(mid) : null, n = m ? m.n : ms.nextNumber();
    const d = store.draw && Array.isArray(store.draw.a) ? store.draw : null;
    const as = {};
    const fill = src => { for (const p of store.players) as[p.id] = src.a.includes(p.id) ? 'a' : src.b.includes(p.id) ? 'b' : (src.w || []).includes(p.id) ? 'w' : 'o'; };
    if (m) fill(m); else if (d) fill({ a: d.a, b: d.b }); else fill({ a: [], b: [] });
    const na = m ? m.na : d ? teamName(d, 'a', tr(game.sideNames[0])) : tr(game.sideNames[0]);
    const nb = m ? m.nb : d ? teamName(d, 'b', tr(game.sideNames[1])) : tr(game.sideNames[1]);
    const opts = [['a', T.sA], ['b', T.sB], ['w', T.sW], ['o', T.sOut]];
    const list = store.players.slice().sort((x, y) => x.name.localeCompare(y.name));
    dlg.innerHTML = `<form class="dl ms" data-mid="${esc(mid || '')}" data-n="${n}">
      <div class="row" style="justify-content:space-between;align-items:center"><h2>${esc(T.sTitle(n))}</h2><button class="btn ghost sm" type="button" data-close>${T.close}</button></div>
      <p class="mnote">${esc(T.sHelp)}</p>
      <div class="ms-top">
        <label class="f"><span>${T.sDate}</span><input type="date" name="date" value="${esc(m ? m.date : today())}"></label>
        ${d && !m ? `<button class="btn sm" type="button" data-m="fromDraw">${T.sFromDraw}</button>` : ''}
      </div>
      <div class="ms-names">
        <label class="f a"><span>${T.sNameA}</span><input type="text" name="na" maxlength="32" value="${esc(na)}" dir="auto"></label>
        <label class="f b"><span>${T.sNameB}</span><input type="text" name="nb" maxlength="32" value="${esc(nb)}" dir="auto"></label>
      </div>
      <ul class="ms-list">${list.map(p => `<li><span class="fc">${face(p)}</span><b>${esc(p.name)}</b>
        <span class="seg" role="radiogroup" aria-label="${esc(p.name)}">${opts.map(([k, l]) => `<label class="s-${k}"><input type="radio" name="as-${esc(p.id)}" value="${k}" ${as[p.id] === k ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</span></li>`).join('')}</ul>
      <div class="dfoot"><span class="ms-sum" id="msSum"></span><button class="btn pri" type="submit">${T.sSave}</button></div>
    </form>`;
    setupSum();
    dlg.showModal();
  }

  function setupPicks() {
    const out = { a: [], b: [], w: [] };
    for (const i of dlg.querySelectorAll('.ms-list input:checked')) { const id = i.name.slice(3); if (out[i.value]) out[i.value].push(id); }
    return out;
  }
  function setupSum() {
    const s = setupPicks(), el = $('#msSum');
    if (el) el.textContent = `${T.sA} ${s.a.length} · ${T.sB} ${s.b.length} · ${T.sW} ${s.w.length}`;
  }

  async function saveSetup(form) {
    const ms = getMatches(), s = setupPicks();
    if (!s.a.length || !s.b.length) { toast(T.sNeed); return; }
    const mid = form.dataset.mid, old = mid ? ms.byId(mid) : null, n = Number(form.dataset.n);
    const m = cleanMatch({
      ...(old || {}), n, date: form.date.value || today(), a: s.a, b: s.b, w: s.w,
      na: form.na.value.trim().slice(0, 32), nb: form.nb.value.trim().slice(0, 32),
      excluded: (old ? old.excluded : []).filter(id => [...s.a, ...s.b, ...s.w].includes(id)),
      ts: old ? old.ts : Date.now(),
    }, old ? old.id : 'm' + Date.now().toString(36));
    dlg.close();
    selected = m.id;
    await ms.saveMatch(m);
    toast(T.sSaved(n));
  }

  /* ---------- evaluation: one card at a time ---------- */
  function openEval(m, by) {
    const ms = getMatches(), old = by ? ms.voteOf(m.id, by) : null;
    evalState = { m, by, i: 0, r: { ...(old?.r || {}) }, c: { ...(old?.c || {}) }, cmOpen: {}, gk: old?.gk || '', def: old?.def || '', targets: by ? targetsFor(m, by) : [], who: !by };
    const el = document.createElement('div');
    el.className = 'ev'; el.id = 'evBox';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    document.body.appendChild(el); document.body.classList.add('locked');
    drawEval();
  }
  function closeEval() {
    const el = $('#evBox'); if (!el) return;
    el.classList.add('out');
    setTimeout(() => { el.remove(); document.body.classList.remove('locked'); }, 250);
    evalState = null;
  }
  const steps = () => evalState.who ? ['who'] : [...evalState.targets, 'gk', 'def', 'sum'];

  function drawEval() {
    const s = evalState, el = $('#evBox'); if (!s || !el) return;
    const all = steps(), step = all[s.i], nm = names(s.m), me = getMe();
    const rated = s.targets.length;
    const head = `<div class="ev-top">
      <div class="ev-prog">${all.map((_, k) => `<i class="${k < s.i ? 'd' : k === s.i ? 'c' : ''}"></i>`).join('')}</div>
      <div class="ev-meta"><b>${esc(T.mName(s.m.n))}</b>${s.by && me.voter !== s.by ? `<span class="fixing">${esc(T.mFixFor(P(s.by).name))}</span>` : ''}</div>
      <button class="btn sm ghost" type="button" data-ev="close">${T.evClose}</button></div>`;
    let body = '';
    if (step === 'who') {
      const r = results(s.m, getMatches().votes);
      body = `<div class="ev-q"><h2>${T.evWho}</h2><p>${esc(T.evWhoHelp)}</p></div>
        <div class="ev-grid">${votersOf(s.m).map(id => `<button type="button" class="ev-pick${r.done.includes(id) ? ' was' : ''}" data-who="${esc(id)}"><span class="fc">${face(P(id))}</span><b>${esc(P(id).name)}</b>${r.done.includes(id) ? '<small>✓</small>' : ''}</button>`).join('')}</div>`;
    } else if (step === 'gk' || step === 'def') {
      const cur = s[step];
      body = `<div class="ev-q"><span class="ev-icon">${step === 'gk' ? '🧤' : '🛡️'}</span><h2>${step === 'gk' ? T.evGk : T.evDef}</h2></div>
        <div class="ev-grid">${s.targets.map(id => `<button type="button" class="ev-pick ${sideOf(s.m, id)}${cur === id ? ' on' : ''}" data-pickv="${esc(id)}" aria-pressed="${cur === id}"><span class="fc">${face(P(id))}</span><b>${esc(P(id).name)}</b></button>`).join('')}</div>
        <div class="ev-nav"><button class="btn" type="button" data-ev="back">${T.evBack}</button><button class="btn pri" type="button" data-ev="next" ${cur ? '' : 'disabled'}>${T.evNext}</button></div>`;
    } else if (step === 'sum') {
      body = `<div class="ev-q"><h2>${T.evSum}</h2></div>
        <ul class="ev-sum">${s.targets.map((id, k) => `<li><button type="button" data-goto="${k}"><span class="fc">${face(P(id))}</span><b>${esc(P(id).name)}</b><span class="kit ${sideOf(s.m, id)}"></span>${s.c[id] ? '<span class="cm-i" title="💬">💬</span>' : ''}<i>${fmt(s.r[id])}</i></button></li>`).join('')}
          <li class="pk"><button type="button" data-goto="${rated}">🧤 ${T.mBestGk}: <b>${esc(P(s.gk).name)}</b></button></li>
          <li class="pk"><button type="button" data-goto="${rated + 1}">🛡️ ${T.mBestDef}: <b>${esc(P(s.def).name)}</b></button></li></ul>
        <div class="ev-nav"><button class="btn" type="button" data-ev="back">${T.evBack}</button><button class="btn pri" type="button" data-ev="send">${T.evSend}</button></div>`;
    } else {
      const id = step, p = P(id), side = sideOf(s.m, id);
      if (s.r[id] == null) s.r[id] = 6;
      const v = s.r[id], idx = SCORES.indexOf(snap(v));
      body = `<div class="ev-card ${side}" style="--t:${s.i}">
          <div class="ev-face"><span class="fc">${face(p)}</span></div>
          <h2>${esc(p.name)}</h2><span class="ev-team"><span class="kit ${side}"></span>${esc(nm[side])}</span>
        </div>
        <div class="ev-rate">
          <span class="ev-l">${T.evRate} <small>${esc(T.evOf(s.i + 1, rated))}</small></span>
          <div class="ev-score"><button type="button" class="ev-pm" data-ev="minus" aria-label="−0.5">−</button>
            <output id="evVal" class="${tier(Math.round(v * 10))}">${fmt(v)}</output>
            <button type="button" class="ev-pm" data-ev="plus" aria-label="+0.5">+</button></div>
          <span class="ev-word" id="evWord">${esc(word(v))}</span>
          <input type="range" id="evRange" min="0" max="${SCORES.length - 1}" step="1" value="${idx}" aria-label="${esc(T.evRate)}">
          <div class="ev-ticks"><span>1</span><span>5</span><span>9.9</span></div>
        </div>
        ${canComment() ? (s.cmOpen[id] || s.c[id] ? `<div class="ev-cm"><label for="evCm">💬 ${esc(T.evCmTitle(p.name))}</label>
          <textarea id="evCm" maxlength="140" rows="2" dir="auto" placeholder="${esc(T.evCmPh)}">${esc(s.c[id] || '')}</textarea>
          <small>${esc(T.evCmHelp(p.name))}</small></div>` : `<button type="button" class="ev-cmbtn" data-ev="cm">💬 ${esc(T.evCmAdd)}</button>`) : ''}
        <div class="ev-nav"><button class="btn" type="button" data-ev="back" ${s.i ? '' : 'disabled'}>${T.evBack}</button><button class="btn pri" type="button" data-ev="next">${T.evNext}</button></div>`;
    }
    el.innerHTML = `<div class="ev-in">${head}<div class="ev-body" key="${s.i}">${body}</div></div>`;
    el.querySelector('[data-ev="next"],[data-ev="send"],.ev-pick')?.focus({ preventScroll: true });
  }

  /** Comments are personal: only when he votes for himself, on the own backend (where the server keeps them private). */
  const canComment = () => { const me = getMe(); return me.auth && evalState && evalState.by === me.voter; };

  function setScore(idx) {
    const s = evalState, id = steps()[s.i];
    const k = Math.max(0, Math.min(SCORES.length - 1, idx)), v = SCORES[k];
    s.r[id] = v;
    const out = $('#evVal'); out.textContent = fmt(v); out.className = tier(Math.round(v * 10));
    out.classList.remove('bump'); void out.offsetWidth; out.classList.add('bump');
    $('#evWord').textContent = word(v);
    $('#evRange').value = k;
  }

  async function sendEval() {
    const s = evalState, ms = getMatches();
    const r = {}; for (const id of s.targets) if (s.r[id] != null) r[id] = snap(s.r[id]);
    const old = ms.voteOf(s.m.id, s.by);
    const c = {}; for (const id of s.targets) { const t = String(s.c[id] || '').replace(/\s+/g, ' ').trim().slice(0, 140); if (t) c[id] = t; }
    // c is sent only by the voter himself; when the admin fixes someone's notes the server keeps that person's comments
    const vote = { mid: s.m.id, by: s.by, r, gk: s.gk, def: s.def, ts: Date.now(), ...(canComment() ? { c } : {}), ...(old?.uid ? { uid: old.uid } : {}) };
    const btn = $('#evBox [data-ev="send"]'); if (btn) btn.disabled = true;
    const ok = await ms.saveVote(vote);
    if (ok === false) { toast(T.evFail); if (btn) btn.disabled = false; return; }
    closeEval();
    toast(T.evSent);
  }

  function onEvalClick(e) {
    const s = evalState; if (!s) return;
    const t = e.target;
    const who = t.closest('[data-who]');
    if (who) { const ms = getMatches(), old = ms.voteOf(s.m.id, who.dataset.who); Object.assign(s, { by: who.dataset.who, who: false, i: 0, targets: targetsFor(s.m, who.dataset.who), r: { ...(old?.r || {}) }, c: { ...(old?.c || {}) }, gk: old?.gk || '', def: old?.def || '' }); drawEval(); return; }
    const pv = t.closest('[data-pickv]');
    if (pv) { s[steps()[s.i]] = pv.dataset.pickv; drawEval(); return; }
    const go = t.closest('[data-goto]');
    if (go) { s.i = Number(go.dataset.goto); drawEval(); return; }
    const a = t.closest('[data-ev]'); if (!a) return;
    const act = a.dataset.ev, cur = SCORES.indexOf(snap(s.r[steps()[s.i]]));
    if (act === 'close') closeEval();
    if (act === 'cm') { s.cmOpen[steps()[s.i]] = true; drawEval(); setTimeout(() => $('#evCm')?.focus(), 380); return; }
    if (act === 'minus') setScore(cur - 1);
    if (act === 'plus') setScore(cur + 1);
    if (act === 'back' && s.i > 0) { s.i--; drawEval(); }
    if (act === 'next') { if (s.i < steps().length - 1) { s.i++; drawEval(); } }
    if (act === 'send') sendEval();
  }

  /* ---------- man of the match reveal ---------- */
  function playMotm(m) {
    const ms = getMatches(), r = results(m, ms.votes); if (!r.complete || !r.motm) return;
    const game = getGame(), p = P(r.motm.id), side = sideOf(m, r.motm.id), t = tier(Math.round(r.motm.avg * 10));
    const mini = (id, label, val, me) => {
      const q = P(id);
      return `<div class="wom ${tier(Math.round((val || 6) * 10))}${me ? ' me' : ''}"><span class="wo-o">${val != null ? fmt(val) : ''}<small>${esc(label)}</small></span><span class="wo-f">${face(q)}</span><b>${esc(q.name)}</b></div>`;
    };
    const avgOf = id => r.rank.find(x => x.id === id)?.avg ?? null;
    const row = [];
    if (r.gk) row.push(mini(r.gk.id, '🧤 GK', avgOf(r.gk.id)));
    row.push(mini(r.motm.id, '🏆', r.motm.avg, true));
    if (r.def) row.push(mini(r.def.id, '🛡️ DEF', avgOf(r.def.id)));
    const el = document.createElement('div');
    el.className = `wo motmfx ${t} side-${side === 'w' ? 'a' : side}`;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.moAria(p.name));
    el.innerHTML = `
      <div class="wo-bg"></div><div class="wo-beam l"></div><div class="wo-beam r"></div>
      <div class="wo-spark">${'<i></i>'.repeat(18)}</div>
      <div class="mo-conf">${'<i></i>'.repeat(40)}</div>
      <div class="wo-tag">${esc(T.moTag)} · ${esc(T.mName(m.n))}</div>
      <div class="wo-pos">🏆</div>
      <div class="wo-ovr">${fmt(r.motm.avg)}</div>
      <div class="wo-card">${bigCard(p, game, true)}</div>
      <div class="wo-team">
        <h2>${esc(p.name)}</h2>
        <p>${esc(T.moTag)} · ${fmt(r.motm.avg)} / 10</p>
        <div class="wo-row">${row.join('')}</div>
        <button class="btn pri" type="button" data-wo-go>${esc(T.moGo)}</button>
      </div>`;
    document.body.appendChild(el); document.body.classList.add('locked');
    markSeen(m.id);
    const born = Date.now(); let closed = false;
    const close = () => {
      if (closed) return; closed = true;
      el.classList.add('wo-out');
      setTimeout(() => { el.remove(); document.body.classList.remove('locked'); render(); }, 500);
    };
    el.addEventListener('click', e => {
      if (e.target.closest('[data-wo-go]')) return close();
      if (Date.now() - born > 900) { if (!el.classList.contains('wo-end')) el.classList.add('wo-end'); else close(); }
    });
    addEventListener('keydown', function k(e) { if (e.key === 'Escape') { removeEventListener('keydown', k); close(); } });
    setTimeout(() => el.classList.add('wo-end'), 5200);
  }

  /* ---------- player profile ---------- */
  function openProfile(id) {
    const store = getStore(), ms = getMatches(), me = getMe(), p = store?.byId.get(id); if (!p) return;
    document.getElementById('cardDlg')?.open && document.getElementById('cardDlg').close();
    dlg.innerHTML = profileHtml(p, getGame(), { matches: ms.matches, inbox: ms.inbox, mine: me.auth && me.voter === id, byId: store.byId });
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  wireChartTips(dlg);

  /* ---------- clicks ---------- */
  view.addEventListener('click', async e => {
    const pr = e.target.closest('[data-prof]');
    if (pr) { openProfile(pr.dataset.prof); return; }
    const tab = e.target.closest('[data-mid]');
    if (tab) { selected = tab.dataset.mid; delArmed = 0; eraseArmed = ''; render(); return; }
    const a = e.target.closest('[data-m]'); if (!a) return;
    const ms = getMatches(), m = selected ? ms.byId(selected) : null, me = getMe(), act = a.dataset.m;
    if (act === 'new') openSetup(null);
    if (!m) return;
    if (act === 'compo') openSetup(m.id);
    if (act === 'eval') openEval(m, me.auth ? me.voter : null);
    if (act === 'motm') playMotm(m);
    if (act === 'share') {
      const r = results(m, ms.votes); if (!r.complete || !r.motm) return;
      a.disabled = true;
      try { const how = await shareMatch({ match: m, res: r, P, teamNames: names(m) }); if (how === 'downloaded') toast(T.shareSaved); }
      catch (e) { toast(T.shareFail); } finally { a.disabled = false; }
    }
    if (act === 'fix') openEval(m, a.dataset.by);
    if (act === 'del') {
      if (Date.now() - delArmed > 3000) { delArmed = Date.now(); render(); return; }
      delArmed = 0; selected = null; await ms.removeMatch(m.id);
    }
    if (act === 'erase') {
      const by = a.dataset.by;
      if (eraseArmed !== by) { eraseArmed = by; render(); setTimeout(() => { if (eraseArmed === by) { eraseArmed = ''; render(); } }, 3000); return; }
      eraseArmed = ''; await ms.removeVote(m.id, by); toast(T.mErased(P(by).name));
    }
  });
  view.addEventListener('toggle', e => { if (e.target.matches?.('.madm')) admOpen = e.target.open; }, true);
  view.addEventListener('change', e => {
    const c = e.target.closest('[data-count]'); if (!c) return;
    const ms = getMatches(), m = ms.byId(selected); if (!m) return;
    const id = c.dataset.count, ex = new Set(m.excluded);
    if (c.checked) ex.delete(id); else ex.add(id);
    ms.saveMatch({ ...m, excluded: [...ex] });
  });
  dlg.addEventListener('change', e => { if (e.target.matches('.ms-list input')) setupSum(); });
  dlg.addEventListener('click', e => {
    if (e.target === dlg) { dlg.close(); return; }
    if (e.target.closest('[data-m="fromDraw"]')) {
      const d = getStore().draw; if (!d) return;
      for (const i of dlg.querySelectorAll('.ms-list input')) { const id = i.name.slice(3); i.checked = i.value === (d.a.includes(id) ? 'a' : d.b.includes(id) ? 'b' : 'o'); }
      setupSum();
    }
  });
  dlg.addEventListener('submit', e => { e.preventDefault(); saveSetup(e.target); });
  document.addEventListener('click', e => { if (e.target.closest('#evBox')) onEvalClick(e); });
  document.addEventListener('input', e => {
    if (e.target.id === 'evRange') setScore(Number(e.target.value));
    if (e.target.id === 'evCm' && evalState) evalState.c[steps()[evalState.i]] = e.target.value;
  });
  document.addEventListener('keydown', e => {
    if (!evalState || !$('#evBox')) return;
    const step = steps()[evalState.i];
    if (e.key === 'Escape') { e.preventDefault(); closeEval(); return; }
    if (typeof step === 'string' && !['who', 'gk', 'def', 'sum'].includes(step) && e.target.id !== 'evRange' && e.target.id !== 'evCm') {
      const cur = SCORES.indexOf(snap(evalState.r[step]));
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setScore(cur + 1); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setScore(cur - 1); }
    }
  });

  return { render, openProfile, select: mid => { selected = mid; render(); } };
}
