// Kora Team Draw backend for Cloudflare (Worker + D1).
// The static app is served by Cloudflare's assets; this Worker answers /api/* and /_blob/*.
//
//   POST   /api/login        {username, password} → {token, user, first}
//   GET    /api/me           → {user}
//   GET    /api/sync?c=…     → {cols: {<collection>: {<id>: data}}}      (polled by the app)
//   PUT    /api/doc          {path, data}   set a document (permission rules below)
//   DELETE /api/doc?path=…   admin only
//   POST   /api/blob         image bytes → {id, url}
//   DELETE /api/blob?id=…    admin, or whoever uploaded it
//   GET    /_blob/<id>       the image (ids are random, so links can be shared)
//
// Permissions are checked here, on the server:
//   admin  → everything
//   player → his own card (players/<pid>, or games/<game>/players/<pid | f-pid>): the photo only.
//            His level comes from his friends' votes, so he cannot set his own ratings.
//            His own vote for a match he took part in (votes/<mid>__<his card>), until everyone has voted.
//            He cannot add, delete, draw or rename.
//   Other people's votes stay hidden (only "has voted") until every voter of that match has voted.
import { USERS } from './users.js';
import { cleanMatch, votersOf, playersOf, snap } from '../js/core/matches.js';

const MAX_DOC = 200_000, MAX_BLOB = 1_900_000, SESSION_DAYS = 60;
const enc = new TextEncoder();

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const fail = (status, code, message) => json({ error: { code, message } }, status);

/* ---------- tables, created on first use ---------- */
let ready = null;
function ensureTables(db) {
  ready ||= db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (col, id))'),
    db.prepare('CREATE TABLE IF NOT EXISTS blobs (id TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL, owner TEXT NOT NULL, ts INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS logins (username TEXT PRIMARY KEY, first INTEGER NOT NULL, last INTEGER NOT NULL, count INTEGER NOT NULL)'),
  ]).catch(e => { ready = null; throw e; });
  return ready;
}

/* ---------- sessions: signed token, no server state ---------- */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha256hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function makeToken(env, user) {
  const body = b64u(enc.encode(JSON.stringify({ u: user.username, exp: Date.now() + SESSION_DAYS * 864e5 })));
  const sig = b64u(await crypto.subtle.sign('HMAC', await hmacKey(env.SESSION_SECRET), enc.encode(body)));
  return body + '.' + sig;
}
async function readToken(env, req) {
  const h = req.headers.get('authorization') || '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [body, sig] = t.split('.');
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env.SESSION_SECRET), unb64u(sig), enc.encode(body));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body)));
    if (!p || p.exp < Date.now()) return null;
    return USERS.find(x => x.username === p.u) || null;   // removed users lose access at once
  } catch (e) { return null; }
}
const publicUser = u => ({ username: u.username, role: u.role, pid: u.pid });

/* ---------- paths: "players/r-ahmed" → collection "players", id "r-ahmed" ---------- */
function splitPath(path) {
  if (typeof path !== 'string' || !/^[\w-]+(\/[\w-]+)+$/.test(path) || path.length > 200) return null;
  const i = path.lastIndexOf('/');
  return { col: path.slice(0, i), id: path.slice(i + 1) };
}
const validCol = c => typeof c === 'string' && /^[\w-]+(\/[\w-]+)*$/.test(c) && c.length < 150;

/** The card a player may edit in this collection, or null. */
function ownCard(user, col, id) {
  if (col === 'players') return id === user.pid;
  if (/^games\/[\w-]+\/players$/.test(col)) return id === user.pid || id === 'f-' + user.pid;
  return false;
}

/** What a player is allowed to change on his card: the photo. */
function playerPatch(data) {
  const out = {};
  if ('photo' in data) {
    const ph = String(data.photo || '');
    if (ph === '' || /^\/_blob\/[\w-]{8,64}$/.test(ph)) { out.photo = ph; out.photoId = ph ? ph.slice(7) : ''; }
  }
  return out;
}

/* ---------- handlers ---------- */
async function login(req, env) {
  let body; try { body = await req.json(); } catch (e) { return fail(400, 'bad_request', 'JSON expected'); }
  const username = String(body.username || '').trim().toLowerCase();
  const user = USERS.find(u => u.username === username);
  const hash = await sha256hex('kora-team-draw:' + String(body.password || ''));
  if (!user || hash !== user.pass) return fail(401, 'bad_login', 'Wrong username or password');
  const now = Date.now();
  const seen = await env.DB.prepare('SELECT count FROM logins WHERE username = ?').bind(username).first();
  await env.DB.prepare('INSERT INTO logins (username, first, last, count) VALUES (?, ?, ?, 1) ON CONFLICT(username) DO UPDATE SET last = excluded.last, count = count + 1')
    .bind(username, now, now).run();
  return json({ token: await makeToken(env, user), user: publicUser(user), first: !seen });
}

async function readCol(env, c) {
  const { results } = await env.DB.prepare('SELECT id, data FROM docs WHERE col = ?').bind(c).all();
  const out = {};
  for (const r of results) { try { out[r.id] = JSON.parse(r.data); } catch (e) { /* skip broken row */ } }
  return out;
}

/** Matches whose every voter has voted. */
function finishedMatches(matchDocs, voteDocs) {
  const done = new Set();
  for (const [mid, m] of Object.entries(matchDocs)) {
    const voters = votersOf(cleanMatch(m, mid));
    const by = new Set(Object.values(voteDocs).filter(v => v && v.mid === mid).map(v => v.by));
    if (voters.length && voters.every(id => by.has(id))) done.add(mid);
  }
  return done;
}

/** His card ids: the roster id, its Billard copy, and any card whose name is his username. */
async function cardsOf(env, user) {
  const ids = new Set([user.pid, 'f-' + user.pid]);
  const players = await readCol(env, 'players');
  for (const [id, p] of Object.entries(players)) if (p && letters(p.name) === letters(user.username)) ids.add(id);
  return ids;
}

async function sync(url, env, user) {
  const cols = url.searchParams.getAll('c').filter(validCol).slice(0, 12);
  const out = {};
  for (const c of cols) if (c !== 'inbox') out[c] = await readCol(env, c);
  const wantsInbox = cols.includes('inbox');
  if (out.votes || wantsInbox) {
    const votes = { ...(out.votes || await readCol(env, 'votes')) };   // untouched copy: out.votes gets cleaned below
    const finished = finishedMatches(out.matches || await readCol(env, 'matches'), votes);
    if (out.votes) for (const [id, v] of Object.entries(out.votes)) {
      if (!v) continue;
      if (v.uid === user.username) continue;                                   // his own vote, comments included
      if (user.role !== 'admin' && !finished.has(v.mid)) { out.votes[id] = { mid: v.mid, by: v.by, done: true }; continue; }   // "voted", not how
      const { c, ...rest } = v; out.votes[id] = rest;                          // comments are for their target only
    }
    if (wantsInbox) {
      // comments written to him, after the match is over, without who wrote them (shuffled by sorting on the text)
      const mine = await cardsOf(env, user), list = [];
      for (const v of Object.values(votes)) {
        if (!v || !v.c || !finished.has(v.mid)) continue;
        for (const [to, text] of Object.entries(v.c)) if (mine.has(to) && text) list.push({ mid: v.mid, to, text });
      }
      list.sort((x, y) => x.mid.localeCompare(y.mid) || x.text.localeCompare(y.text));
      out.inbox = Object.fromEntries(list.map((x, i) => [`${x.mid}-${i}`, x]));
    }
  }
  return json({ cols: out, t: Date.now() });
}

const letters = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** A player's vote: only his own, only for a match he is in, only until everyone has voted. */
async function putVote(env, user, where, data) {
  const mid = String(data.mid || ''), by = String(data.by || '');
  if (where.id !== `${mid}__${by}`) return fail(400, 'invalid_argument', 'Vote id must be <match>__<voter>');
  const mrow = await env.DB.prepare('SELECT data FROM docs WHERE col = ? AND id = ?').bind('matches', mid).first();
  if (!mrow) return fail(404, 'not_found', 'No such match');
  const m = cleanMatch(JSON.parse(mrow.data), mid);
  if (user.role !== 'admin') {
    let his = by === user.pid;
    if (!his) {   // his card was added by hand (random id): accept it when its name is his username
      const card = await env.DB.prepare('SELECT data FROM docs WHERE col = ? AND id = ?').bind('players', by).first();
      his = !!card && letters(JSON.parse(card.data).name) === letters(user.username);
    }
    if (!his) return fail(403, 'permission_denied', 'Only your own vote');
    const voters = votersOf(m);
    if (!voters.includes(by)) return fail(403, 'permission_denied', 'You are not a voter of this match');
    const votes = await readCol(env, 'votes');
    const already = new Set(Object.values(votes).filter(v => v && v.mid === mid).map(v => v.by));
    if (already.has(by) && voters.every(id => already.has(id))) return fail(403, 'closed', 'Everyone voted: results are final');
  }
  const plays = playersOf(m), r = {};
  for (const id of plays) if (id !== by && data.r && data.r[id] != null) { const s = snap(data.r[id]); if (s) r[id] = s; }
  const pick = id => (plays.includes(id) && id !== by) ? id : '';
  const oldRow = await env.DB.prepare('SELECT data FROM docs WHERE col = ? AND id = ?').bind('votes', where.id).first();
  const old = oldRow ? JSON.parse(oldRow.data) : null;
  // who owns this vote: the player himself; when the admin fixes someone else's vote, it stays that person's
  const uid = (user.role !== 'admin' || by === user.pid) ? user.username : (old ? old.uid || '' : String(data.uid || ''));
  // private comments: one short line per player, only the player it is about will read it
  let c = {};
  if (data.c && typeof data.c === 'object') {
    for (const id of plays) if (id !== by && typeof data.c[id] === 'string') { const t = data.c[id].replace(/\s+/g, ' ').trim().slice(0, 140); if (t) c[id] = t; }
  } else if (user.role === 'admin' && old && old.c) c = old.c;   // the admin fixing notes never sees nor drops them
  const fixing = user.role === 'admin' && old && old.uid && old.uid !== user.username;
  return { mid, by, r, gk: pick(data.gk), def: pick(data.def), c, uid, ts: Date.now(), ...(fixing ? { fixed: true } : {}) };
}

async function putDoc(req, env, user) {
  let body; try { body = await req.json(); } catch (e) { return fail(400, 'bad_request', 'JSON expected'); }
  const where = splitPath(body.path);
  if (!where || !body.data || typeof body.data !== 'object' || Array.isArray(body.data)) return fail(400, 'invalid_argument', 'Bad path or data');
  let data = body.data;
  if (where.col === 'votes') {
    const v = await putVote(env, user, where, data);
    if (v instanceof Response) return v;
    data = v;
  } else if (user.role !== 'admin') {
    if (!ownCard(user, where.col, where.id)) return fail(403, 'permission_denied', 'Only your own card');
    const row = await env.DB.prepare('SELECT data FROM docs WHERE col = ? AND id = ?').bind(where.col, where.id).first();
    if (!row) return fail(403, 'permission_denied', 'Your card is not in this squad yet');
    data = { ...JSON.parse(row.data), ...playerPatch(data) };
  }
  const text = JSON.stringify(data);
  if (text.length > MAX_DOC) return fail(400, 'invalid_argument', 'Document too large');
  await env.DB.prepare('INSERT INTO docs (col, id, data, ts) VALUES (?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, ts = excluded.ts')
    .bind(where.col, where.id, text, Date.now()).run();
  return json({ ok: true, data });
}

async function deleteDoc(url, env, user) {
  if (user.role !== 'admin') return fail(403, 'permission_denied', 'Admin only');
  const where = splitPath(url.searchParams.get('path'));
  if (!where) return fail(400, 'invalid_argument', 'Bad path');
  await env.DB.prepare('DELETE FROM docs WHERE col = ? AND id = ?').bind(where.col, where.id).run();
  return json({ ok: true });
}

async function putBlob(req, env, user) {
  const type = (req.headers.get('content-type') || '').split(';')[0].trim();
  if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) return fail(400, 'invalid_argument', 'Images only');
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX_BLOB) return fail(400, 'invalid_argument', 'Image too large');
  const id = b64u(crypto.getRandomValues(new Uint8Array(16)));
  await env.DB.prepare('INSERT INTO blobs (id, type, data, owner, ts) VALUES (?, ?, ?, ?, ?)')
    .bind(id, type, buf, user.username, Date.now()).run();
  return json({ id, url: '/_blob/' + id });
}

async function deleteBlob(url, env, user) {
  const id = url.searchParams.get('id') || '';
  const row = await env.DB.prepare('SELECT owner FROM blobs WHERE id = ?').bind(id).first();
  if (!row) return json({ ok: true });
  if (user.role !== 'admin' && row.owner !== user.username) return fail(403, 'permission_denied', 'Not yours');
  await env.DB.prepare('DELETE FROM blobs WHERE id = ?').bind(id).run();
  return json({ ok: true });
}

async function getBlob(id, env) {
  const row = await env.DB.prepare('SELECT type, data FROM blobs WHERE id = ?').bind(id).first();
  if (!row) return new Response('Not found', { status: 404 });
  // D1 hands BLOB columns back as an array of numbers; Uint8Array accepts that and real buffers alike
  return new Response(new Uint8Array(row.data), { headers: { 'content-type': row.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, m = req.method;
    if (!p.startsWith('/api/') && !p.startsWith('/_blob/')) return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
    if (p === '/api/health') return json({ kora: true, ready: !!(env.DB && env.SESSION_SECRET) });
    if (!env.DB) return fail(500, 'setup', 'D1 database binding "DB" is missing (see README)');
    if (!env.SESSION_SECRET) return fail(500, 'setup', 'Secret SESSION_SECRET is missing (see README)');
    try {
      await ensureTables(env.DB);
      if (p.startsWith('/_blob/') && m === 'GET') return getBlob(p.slice(7), env);
      if (p === '/api/login' && m === 'POST') return login(req, env);
      const user = await readToken(env, req);
      if (!user) return fail(401, 'unauthenticated', 'Log in first');
      if (p === '/api/me') return json({ user: publicUser(user) });
      if (p === '/api/sync' && m === 'GET') return sync(url, env, user);
      if (p === '/api/doc' && m === 'PUT') return putDoc(req, env, user);
      if (p === '/api/doc' && m === 'DELETE') return deleteDoc(url, env, user);
      if (p === '/api/blob' && m === 'POST') return putBlob(req, env, user);
      if (p === '/api/blob' && m === 'DELETE') return deleteBlob(url, env, user);
      return fail(404, 'not_found', 'No such endpoint');
    } catch (e) {
      return fail(500, 'server', String(e && e.message || e));
    }
  },
};
