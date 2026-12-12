// App controller: picks the game, connects storage, renders, and handles clicks.
// Game rules live in js/games/<id>/; shared logic in js/core; screen pieces in js/ui; wording in js/ui/text.js.
import { $, esc, toast } from './core/util.js';
import { getCaps } from './core/caps.js';
import { Store, normalize } from './core/store.js';
import { evaluate, canDraw, makeDraw, fairness, sizes } from './core/draw.js';
import { newAvatarSeed } from './core/avatar.js';
import { loadRoster, missing, addFromRoster } from './core/roster.js';
import { shrinkAvatar, storePhoto, dropPhoto, face } from './core/photos.js';
import { matchFiles, whenFolderAvatarFound } from './core/avatars3d.js';
import { Stage, webglAvailable } from './core/scene3d.js';
import { miniCard, bigCard, tier } from './ui/cards.js';
import { sheet, sheetPlaceholder, balance } from './ui/board.js';
import { createEditor } from './ui/editor.js';
import { enableTilt } from './ui/tilt.js';
import { T, applyLang } from './ui/text.js';
import { getLang, setLang, tr, nickOf, teamName, setBanter, newTeamNames } from './core/lang.js';
import { GAMES, findGame } from './games/index.js';
import { showLogin } from './ui/login.js';
import { playWalkout } from './ui/walkout.js';
import { MatchStore, playerStats, votersOf } from './core/matches.js';
import { createMatchesUI } from './ui/matches.js';
import { newBadges, markBadges, playBadges } from './ui/profile.js';
import { level, level99, fmt, ten, forDraw } from './core/level.js';

const portrait = matchMedia('(max-width:600px)');
const cardDlg = $('#cardDlg');
let caps = { db: null, assets: null, auth: null }, game = null, store = null, roster = [], cardId = null, stage = null;

/* ---------- who is using the app ----------
   No login (claude.ai artifact, or this browser only): everyone can change everything.
   With login (own backend, e.g. Cloudflare): admin changes everything, a player only his own card. */
let me = null, pendingWalkout = null, matchStore = null, view = 'draw';
const isAdmin = () => !caps.auth || me?.role === 'admin';
function mineId() {
  if (!me || !store) return null;
  if (store.byId.has(me.pid)) return me.pid;
  if (store.byId.has('f-' + me.pid)) return 'f-' + me.pid;
  // a card added by hand (random id) whose name is his username, e.g. "B.Mohamed" for bmohamed
  const n = letters(me.username), p = store.players.find(x => letters(x.name) === n);
  return p ? p.id : null;
}
const letters = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/* ---------- real matches and votes (football only) ---------- */
const hasMatches = () => !!game && game.id === 'football';
const matchesUI = createMatchesUI({
  getStore: () => (hasMatches() ? store : null), getMatches: () => matchStore, getGame: () => game,
  getMe: () => ({ auth: !!caps.auth, admin: isAdmin(), voter: hasMatches() ? mineId() : null }),
});
function onMatches() {
  if (hasMatches() && store) store.setPeer(playerStats(matchStore.matches, matchStore.votes));   // re-renders everything
  else renderMatches();
}
function renderMatches() {
  const on = hasMatches(), v = on ? view : 'draw';
  $('#views').hidden = !on;
  $('#drawView').hidden = v !== 'draw'; $('#matchView').hidden = v !== 'matches';
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === v));
  // red badge: matches where I still have to vote
  const id = on && caps.auth ? mineId() : null, ms = matchStore;
  let todo = 0;
  if (id && ms && ms.ready) for (const m of ms.matches) {
    const voters = votersOf(m);
    if (voters.includes(id) && !ms.voteOf(m.id, id)) todo++;
  }
  $('#vBadge').hidden = !todo; $('#vBadge').textContent = todo;
  matchesUI.render();
  // a badge he has not seen yet on this device: celebrate it (after the walkout)
  if (id && ms && ms.ready && store.confirmed && !pendingWalkout && !document.querySelector('.wo')) {
    const fresh = newBadges(me.username, store.byId.get(id));
    if (fresh.length) setTimeout(() => playBadges(fresh, () => markBadges(me.username, store.byId.get(id))), 400);
  }
}
function setView(v) {
  view = v === 'matches' ? 'matches' : 'draw';
  try { localStorage.setItem('kora.view', view); } catch (e) { /* ignore */ }
  renderMatches();
  if (view === 'draw' && stage) stage.setPortrait(portrait.matches);   // the 3D view was hidden: let it re-measure
  scrollTo({ top: 0 });
}

const editor = createEditor({ getGame: () => game, getStore: () => store, beforeOpen: () => cardDlg.open && cardDlg.close() });
enableTilt();
whenFolderAvatarFound(() => render());

/* ---------- 3D stage (falls back to the 2D board when WebGL is missing) ---------- */
function ensureStage() {
  if (stage !== null || !webglAvailable()) return stage;
  try {
    stage = new Stage($('#b3d'), { onPick: id => openCard(id) });
    stage.setPortrait(portrait.matches);
    $('#board').classList.add('is3d');
    $('#hint3d').hidden = false;
  } catch (e) { stage = false; }
  return stage;
}

/* ---------- game switching ---------- */
function loadStyles(g) {
  if (!g.styles || document.querySelector(`link[data-game="${g.id}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = g.styles; l.dataset.game = g.id;
  document.head.appendChild(l);
}

function renderGameTabs() {
  $('#games').hidden = GAMES.length < 2;
  $('#games').innerHTML = GAMES.map(g => `<button type="button" data-game="${g.id}" aria-pressed="${g === game}">${g.icon || ''}${esc(tr(g.label || g.name))}</button>`).join('');
}

async function switchGame(id) {
  const next = findGame(id);
  if (store && next === game) return;
  store?.stop();
  game = next;
  try { localStorage.setItem('kora.game', game.id); } catch (e) { /* ignore */ }
  if (location.hash.slice(1) !== game.id) history.replaceState(null, '', '#' + game.id);
  loadStyles(game);
  renderGameTabs();
  if (ensureStage()) stage.setGame(game);
  store = new Store(game, caps, { onChange: render, onProblem: k => toast(T.problems[k] || T.problems.write) });
  if (!isAdmin()) store.readOnly = true;   // players see everything but change only their card
  if (hasMatches() && matchStore) store.peer = playerStats(matchStore.matches, matchStore.votes);
  roster = [];
  render();
  store.start();
  const g = game;
  roster = await loadRoster(g);
  if (g === game) render();
}

/* ---------- rendering ---------- */
function render() {
  if (!store) return;
  renderStatus(); renderSquad(); renderDraw(); renderMatches(); maybeWalkout();
}

function maybeWalkout() {
  if (!pendingWalkout || !store.confirmed || pendingWalkout.timer) return;
  // give the draw a moment to arrive too, so his teammates are known
  pendingWalkout.timer = setTimeout(startWalkout, 600);
}
function startWalkout() {
  const w = pendingWalkout, id = mineId(); pendingWalkout = null;
  if (!w) return;
  if (id) playWalkout({ game, store, player: store.byId.get(id), first: w.first });
  else if (!isAdmin()) toast(T.noCardYet);
}

function renderStatus() {
  let text = T.loading, cls = '';
  if (store.mode === 'db') { text = store.readOnly ? T.syncView : T.syncShared; cls = store.readOnly ? 'warn' : 'ok'; }
  if (store.mode === 'local') { text = T.syncLocal; cls = 'warn'; }
  if (caps.auth && !isAdmin()) { text = T.syncShared; cls = 'ok'; }
  $('#meChip').hidden = !me;
  if (me) {
    const nm = store.byId.get(mineId())?.name || me.username;
    $('#meName').textContent = me.role === 'admin' ? T.meAdmin(nm) : T.mePlayer(nm);
  }
  $('#sync').className = 'chip ' + cls;
  $('#sync span').textContent = text;
  $('#addBtn').hidden = store.readOnly;
  $('#dTitle').textContent = tr(game.drawTitle);
  $('#foot').textContent = tr(game.note);
}

function renderDraw() {
  const playing = store.playing, n = playing.length, ok = canDraw(game, n) && !store.readOnly;
  const btn = $('#drawBtn');
  btn.disabled = !ok;
  btn.querySelector('span').textContent = canDraw(game, n) ? T.drawN(...sizes(n)) : T.drawTeams;
  $('#dSub').textContent =
    !store.ready ? T.loading :
    n === 0 ? T.subNone :
    n < game.minPlayers ? T.subMin(game.minPlayers) :
    n > game.maxPlayers ? T.subMax(game.maxPlayers) :
    n % 2 ? T.subOdd(n) : T.subReady(n);

  const d = store.draw && Array.isArray(store.draw.a) ? store.draw : null;
  const A = d ? d.a.filter(id => store.byId.has(id)) : [], B = d ? d.b.filter(id => store.byId.has(id)) : [];
  const lv = drawLevels();
  const ea = A.length ? evaluate(game, A, lv) : null, eb = B.length ? evaluate(game, B, lv) : null;
  $('#namesBtn').disabled = !d || store.readOnly;
  $('#copyBtn').disabled = !d;
  const has = !!(ea && eb);

  // board: 3D stage, or the game's 2D board
  const msg = $('#boardMsg');
  msg.hidden = has; msg.innerHTML = `<div>${store.players.length ? T.boardReady : T.boardEmpty}</div>`;
  if (stage) {
    const list = has ? game.scene3d.place(ea, eb).map(s => {
      const p = store.byId.get(s.id);
      return { ...s, player: p, ovr: fmt(level(p, game)), tier: tier(level99(p, game)) };
    }) : [];
    stage.setPlayers(list, has ? String(d.ts) : '');
  } else {
    $('#board').className = 'board ' + game.board.className;
    $('#b2d').innerHTML = game.board.markings(portrait.matches) + (has ? game.board.render(ea, eb, { byId: store.byId, portrait: portrait.matches, game }) : '');
  }

  if (!has) {
    $('#sheetA').className = 'sheet a ph'; $('#sheetA').innerHTML = sheetPlaceholder(tr(game.sideNames[0]));
    $('#sheetB').className = 'sheet b ph'; $('#sheetB').innerHTML = sheetPlaceholder(tr(game.sideNames[1]));
    $('#bal').hidden = true;
    return;
  }
  $('#sheetA').className = 'sheet a'; $('#sheetA').innerHTML = sheet(ea, teamName(d, 'a', tr(game.sideNames[0])), 'a', store, game, !store.readOnly);
  $('#sheetB').className = 'sheet b'; $('#sheetB').innerHTML = sheet(eb, teamName(d, 'b', tr(game.sideNames[1])), 'b', store, game, !store.readOnly);
  const ticked = new Set(playing.map(p => p.id)), drawn = new Set([...A, ...B]);
  const stale = ticked.size !== drawn.size || [...ticked].some(id => !drawn.has(id));
  $('#bal').hidden = false;
  $('#bal').innerHTML = balance(ea, eb, fairness(ea, eb), stale);
}

function renderSquad() {
  const el = $('#squad'), ro = store.readOnly, players = store.players;
  const fromRoster = (store.confirmed && !ro) ? missing(roster, store) : [];
  $('#cnt').textContent = players.length ? T.playingOf(store.playing.length, players.length) : '';
  $('#rmSamples').hidden = ro || !players.some(p => p.sample);
  $('#allBtn').hidden = $('#noneBtn').hidden = $('#avBulk').hidden = ro || !players.length;
  const rb = $('#rosterBtn');
  rb.hidden = !fromRoster.length || !players.length;
  rb.textContent = T.addFromRoster(fromRoster.length);
  const sb = $('#shareBtn'), src = game.shareFrom ? findGame(game.shareFrom) : null;
  sb.hidden = ro || !src || src === game || !store.confirmed;
  if (src) sb.textContent = T.fromGame(tr(src.label || src.name));

  if (!store.ready) { el.innerHTML = `<div class="blank"><p>${T.loading}</p></div>`; return; }
  if (!players.length) {
    el.innerHTML = `<div class="blank"><h3 style="font-size:28px">${T.noPlayers}</h3>
      <p>${esc(T.noPlayersText(game.stats.map(s => tr(s.label)).join(getLang() === 'ar' ? '، ' : ', ')))}</p>
      ${ro ? '' : `<div class="row" style="justify-content:center">
        ${fromRoster.length ? `<button class="btn pri" type="button" data-act="roster">${T.addRoster(fromRoster.length)}</button>` : `<button class="btn pri" type="button" data-act="add">${T.addFirst}</button>`}
        ${!sb.hidden ? `<button class="btn" type="button" data-act="pick">${esc(sb.textContent)}</button>` : ''}
        ${game.samples?.length ? `<button class="btn" type="button" data-act="samples">${T.trySamples(game.samples.length)}</button>` : ''}</div>`}</div>`;
    return;
  }
  const list = players.slice().sort((a, b) => (b.on - a.on) || (level(b, game) - level(a, game)) || a.name.localeCompare(b.name));
  el.innerHTML = '<div class="grid">' + list.map(p => miniCard(p, game, ro)).join('') + '</div>';
}

/** The squad as the draw sees it: once friends have rated a player, that rating sets his level. */
function drawLevels() { return new Map(store.players.map(p => [p.id, forDraw(p, game)])); }

function openCard(id) {
  const p = store.byId.get(id); if (!p) return;
  cardId = id;
  const mine = !isAdmin() && id === mineId();
  $('#cardBody').innerHTML = bigCard(p, game, store.readOnly) +
    (mine ? `<div class="row cardacts"><button class="btn pri sm" type="button" data-act="editMine">${esc(T.editMine)}</button></div>` : '');
  if (!cardDlg.open) cardDlg.showModal();
}

/* ---------- actions ---------- */
async function addSamples() {
  const base = Date.now();
  for (const [i, s] of game.samples.entries()) {
    const p = normalize(game, { ...s, on: true, sample: true, av: newAvatarSeed(), ts: base + i }, `s${base.toString(36)}${i}`);
    await store.savePlayer(setBanter(game, p, { others: store.players }));
  }
  toast(T.samplesAdded(game.samples.length));
}

/** Many 3D avatar files at once; each file is named after a player (aziz.png). */
async function bulkAvatars(files) {
  const { matched, unmatched } = matchFiles(files, store.players);
  if (!matched.length) { toast(T.avatarsNone); return; }
  toast(T.avatarsBusy(matched.length));
  let done = 0;
  for (const { file, player } of matched) {
    try {
      const r = await storePhoto(store.assets, await shrinkAvatar(file));
      if (player.avatar3dId && player.avatar3dId !== r.photoId) dropPhoto(store.assets, player.avatar3dId);
      await store.savePlayer({ ...store.byId.get(player.id), avatar3d: r.photo, avatar3dId: r.photoId });
      done++;
    } catch (e) { unmatched.push(file.name); }
  }
  toast(T.avatarsDone(done, unmatched));
}

/* ---------- team names: click the pencil, type, Enter ---------- */
function startRename(side) {
  const h = $(side === 'a' ? '#sheetA' : '#sheetB').querySelector('h2');
  if (!h || !store.draw || store.readOnly) return;
  const inp = document.createElement('input');
  inp.className = 'tname'; inp.maxLength = 32; inp.value = h.textContent; inp.setAttribute('aria-label', T.renameTeam);
  h.replaceWith(inp); inp.focus(); inp.select();
  let done = false;
  const finish = save => {
    if (done) return; done = true;
    const v = inp.value.trim().replace(/\s+/g, ' ').slice(0, 32);
    if (save && v && store.draw && v !== h.textContent) {
      store.saveDraw({ ...store.draw, ...(side === 'a' ? { na: v, naAr: v } : { nb: v, nbAr: v }) });
      toast(T.teamRenamed);
    } else renderDraw();
  };
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  inp.addEventListener('blur', () => finish(true));
}

/* ---------- take players from another game's squad (Billard ← Football) ---------- */
let pickPool = new Map();

/** Read another game's squad once, without switching to it. */
function readSquad(g) {
  return new Promise(resolve => {
    let s = null, over = false;
    const end = () => { if (over || !s) return; over = true; s.stop(); resolve(s.players.slice()); };
    s = new Store(g, caps, { onChange: () => { if (s && s.confirmed) setTimeout(end); }, onProblem: () => setTimeout(end) });
    s.start();
    setTimeout(end, 12000);
  });
}

async function openPicker() {
  const src = findGame(game.shareFrom), srcName = tr(src.label || src.name), forGame = game;
  cardId = null;
  $('#cardBody').innerHTML = `<div class="dl pick"><button class="btn ghost sm x" type="button" data-close>${T.close}</button><p>${T.loading}</p></div>`;
  if (!cardDlg.open) cardDlg.showModal();
  const list = await readSquad(src);
  if (forGame !== game || !cardDlg.open) return;
  const names = new Set(store.players.map(p => p.name.trim().toLowerCase()));
  const avail = list.filter(p => !store.byId.has('f-' + p.id) && !names.has(p.name.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  pickPool = new Map(avail.map(p => [p.id, p]));
  $('#cardBody').innerHTML = `<div class="dl pick"><button class="btn ghost sm x" type="button" data-close>${T.close}</button>
    <h3>${esc(T.pickTitle(srcName))}</h3>
    ${avail.length ? `<p>${esc(T.pickHelp)}</p>
      <ul>${avail.map(p => `<li><label><input type="checkbox" data-pick="${esc(p.id)}" checked><span class="fc">${face(p)}</span><b>${esc(p.name)}</b></label></li>`).join('')}</ul>
      <div class="row"><button class="btn sm" type="button" data-act="pickAll">${T.pickAll}</button><button class="btn pri" type="button" data-act="pickAdd" id="pickAdd">${T.pickAdd(avail.length)}</button></div>`
    : `<p>${esc(T.pickNone(srcName))}</p>`}</div>`;
}

const pickedIds = () => [...$('#cardBody').querySelectorAll('[data-pick]:checked')].map(i => i.dataset.pick);

async function addPicked() {
  const ids = pickedIds().filter(id => pickPool.has(id)); if (!ids.length) return;
  cardDlg.close();
  const base = Date.now();
  for (const [i, id] of ids.entries()) {
    const o = pickPool.get(id);
    // photo links only: the picture stays owned by the other game, so deleting here never deletes it there
    const p = normalize(game, { name: o.name, photo: o.photo, avatar3d: o.avatar3d, av: o.av, on: true, ts: base + i }, 'f-' + id);
    await store.savePlayer(setBanter(game, p, { others: store.players }));
  }
  toast(T.picked(ids.length));
}

function lineupText() {
  const d = store.draw;
  const lv = drawLevels(), ea = evaluate(game, d.a, lv), eb = evaluate(game, d.b, lv);
  if (!ea || !eb) return '';
  const block = (ev, name, dot) => `${dot} ${name} · OVR ${ten(ev.ovr)}\n` + ev.order.map(id => {
    const p = store.byId.get(id); return `${ev.roles[id]}  ${p.name}${nickOf(p) ? ` «${nickOf(p)}»` : ''} (${fmt(level(p, game))})`;
  }).join('\n');
  return `${game.emoji} ${T.copyTitle} ${tr(game.label)} · ${new Date().toLocaleDateString()}\n\n${block(ea, teamName(d, 'a', tr(game.sideNames[0])), '🔴')}\n\n${block(eb, teamName(d, 'b', tr(game.sideNames[1])), '🔵')}`;
}

function copyLineup() {
  const txt = lineupText(); if (!txt) return;
  const fallback = () => {
    $('#cardBody').innerHTML = `<div class="dl" style="background:var(--panelSolid);border-radius:16px"><button class="btn ghost sm x" type="button" data-close>${T.close}</button><textarea id="cpy" readonly>${esc(txt)}</textarea><p style="margin:0;color:var(--muted);font-size:14px">${T.copyHelp}</p></div>`;
    cardDlg.showModal(); const t = $('#cpy'); t.focus(); t.select();
  };
  try { navigator.clipboard.writeText(txt).then(() => toast(T.copied), fallback); }
  catch (e) { fallback(); }
}

document.addEventListener('click', async e => {
  const vb = e.target.closest('button[data-view]');
  if (vb) { setView(vb.dataset.view); return; }
  const g = e.target.closest('button[data-game]');
  if (g) { switchGame(g.dataset.game); return; }
  const o = e.target.closest('[data-open]');
  if (o) { openCard(o.dataset.open); return; }
  if (e.target.closest('[data-close]')) { e.target.closest('dialog')?.close(); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  if (act === 'add') editor.open(null);
  if (act === 'samples') addSamples();
  if (act === 'roster') addFromRoster(game, store, missing(roster, store));
  if (act === 'rename') startRename(a.dataset.side);
  if (act === 'pick') openPicker();
  if (act === 'pickAdd') addPicked();
  if (act === 'pickAll') $('#cardBody').querySelectorAll('[data-pick]').forEach(i => { i.checked = true; });
  if (act === 'edit') editor.open(store.byId.get(cardId));
  if (act === 'profile' && cardId) matchesUI.openProfile(cardId);
  if (act === 'editMine') { const p = store.byId.get(mineId()); if (p) editor.open(p, { limited: true }); }
  if (act === 'renick' || act === 'reav') {
    const p = store.byId.get(cardId); if (!p) return;
    const q = { ...p };
    if (act === 'renick') setBanter(game, q, { others: store.players }); else q.av = newAvatarSeed();
    await store.savePlayer(q); openCard(q.id);
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-pick]')) { const b = $('#pickAdd'); if (b) b.textContent = T.pickAdd(pickedIds().length); }
  if (t.matches('[data-on]')) { const p = store.byId.get(t.dataset.on); if (p) store.savePlayer({ ...p, on: t.checked }); }
});
for (const d of [cardDlg, $('#editDlg')]) d.addEventListener('click', e => { if (e.target === d) d.close(); });

$('#addBtn').addEventListener('click', () => editor.open(null));
$('#allBtn').addEventListener('click', () => store.players.filter(p => !p.on).forEach(p => store.savePlayer({ ...p, on: true })));
$('#noneBtn').addEventListener('click', () => store.players.filter(p => p.on).forEach(p => store.savePlayer({ ...p, on: false })));
$('#rmSamples').addEventListener('click', () => { store.players.filter(p => p.sample).forEach(p => store.removePlayer(p)); toast(T.samplesRemoved); });
$('#rosterBtn').addEventListener('click', () => addFromRoster(game, store, missing(roster, store)));
$('#shareBtn').addEventListener('click', openPicker);
$('#avFiles').addEventListener('change', e => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) bulkAvatars(f); });
$('#drawBtn').addEventListener('click', () => {
  const ids = store.playing.map(p => p.id);
  if (canDraw(game, ids.length)) store.saveDraw(makeDraw(game, ids, drawLevels(), store.draw));
});
$('#namesBtn').addEventListener('click', () => { if (store.draw) store.saveDraw({ ...store.draw, ...newTeamNames(game) }); });
$('#langBtn').addEventListener('click', () => {
  setLang(getLang() === 'ar' ? 'lat' : 'ar');
  applyLang(); renderGameTabs(); render();
  if (cardDlg.open && cardId) openCard(cardId);
});
$('#copyBtn').addEventListener('click', copyLineup);
$('#myCardBtn').addEventListener('click', () => { const id = mineId(); if (id) openCard(id); else toast(T.noCardYet); });
$('#logoutBtn').addEventListener('click', () => { caps.auth?.logout(); location.reload(); });
portrait.addEventListener('change', () => { if (stage) stage.setPortrait(portrait.matches); if (store) renderDraw(); });
addEventListener('hashchange', () => { const id = location.hash.slice(1); if (GAMES.some(g => g.id === id)) switchGame(id); });

/* ---------- boot ---------- */
(async () => {
  let start = location.hash.slice(1);
  if (!GAMES.some(g => g.id === start)) { try { start = localStorage.getItem('kora.game') || ''; } catch (e) { start = ''; } }
  game = findGame(start); loadStyles(game); renderGameTabs();
  caps = await getCaps(10000, { onSignedOut: () => location.reload() });
  if (caps.auth) {
    me = await caps.auth.restore();
    if (!me) { const r = await showLogin(caps.auth); me = r.user; pendingWalkout = { first: r.first }; }
  }
  try { view = localStorage.getItem('kora.view') === 'matches' ? 'matches' : 'draw'; } catch (e) { /* ignore */ }
  matchStore = new MatchStore(caps, { onChange: onMatches, onProblem: () => toast(T.problems.write) });
  matchStore.start();
  switchGame(game.id);
})();
