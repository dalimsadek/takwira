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
//   player → only his own card (players/<pid>, or games/<game>/players/<pid | f-pid>),
//            and only the ratings and the photo. He cannot add, delete, draw or rename.
import { USERS } from './users.js';

const STAT_KEYS = ['gk', 'def', 'att', 'aim', 'power', 'safety'];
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

/** What a player is allowed to change: ratings 1–99 and the photo. */
function playerPatch(data) {
  const out = {};
  for (const k of STAT_KEYS) if (k in data) {
    const n = Math.round(Number(data[k]));
    if (Number.isFinite(n)) out[k] = Math.min(99, Math.max(1, n));
  }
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

async function sync(url, env) {
  const cols = url.searchParams.getAll('c').filter(validCol).slice(0, 12);
  const out = {};
  for (const c of cols) {
    const { results } = await env.DB.prepare('SELECT id, data FROM docs WHERE col = ?').bind(c).all();
    out[c] = {};
    for (const r of results) { try { out[c][r.id] = JSON.parse(r.data); } catch (e) { /* skip broken row */ } }
  }
  return json({ cols: out, t: Date.now() });
}

async function putDoc(req, env, user) {
  let body; try { body = await req.json(); } catch (e) { return fail(400, 'bad_request', 'JSON expected'); }
  const where = splitPath(body.path);
  if (!where || !body.data || typeof body.data !== 'object' || Array.isArray(body.data)) return fail(400, 'invalid_argument', 'Bad path or data');
  let data = body.data;
  if (user.role !== 'admin') {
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
      if (p === '/api/sync' && m === 'GET') return sync(url, env);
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
