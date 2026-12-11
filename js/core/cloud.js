// Connection to the app's own backend (Cloudflare Worker, see worker/index.js).
// It gives the Store the same small interface as the Claude database:
//   db.collection(path).onSnapshot(cb) · db.doc(path).onSnapshot(cb) · .doc(id).set(data) · .delete()
//   assets.upload(blob) → {id, url} · assets.delete(id)
// plus login / logout. Changes from other people arrive by polling every few seconds.

const TOKEN_KEY = 'kora.session';
const POLL_MS = 3500;

class ApiError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}

export async function cloudAvailable(timeoutMs = 2500) {
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeoutMs);
    const r = await fetch('/api/health', { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!r.ok) return false;
    const j = await r.json();
    return !!(j && j.kora);
  } catch (e) { return false; }
}

export function createCloud({ onSignedOut } = {}) {
  let session = null;
  try { session = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null'); } catch (e) { session = null; }

  async function call(method, path, body, raw) {
    const headers = {};
    if (session?.token) headers.authorization = 'Bearer ' + session.token;
    let payload;
    if (raw) { payload = body; headers['content-type'] = body.type || 'application/octet-stream'; }
    else if (body !== undefined) { payload = JSON.stringify(body); headers['content-type'] = 'application/json'; }
    const r = await fetch(path, { method, headers, body: payload, cache: 'no-store' });
    let j = null; try { j = await r.json(); } catch (e) { /* empty */ }
    if (!r.ok) {
      const err = new ApiError(r.status, j?.error?.code || 'http_' + r.status, j?.error?.message);
      if (r.status === 401 && session) { signOut(); onSignedOut?.(); }
      throw err;
    }
    return j;
  }

  function save(s) {
    session = s;
    try { s ? localStorage.setItem(TOKEN_KEY, JSON.stringify(s)) : localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
  }
  function signOut() { save(null); }

  const auth = {
    get user() { return session?.user || null; },
    async restore() {
      if (!session?.token) return null;
      try { const j = await call('GET', '/api/me'); save({ ...session, user: j.user }); return j.user; }
      catch (e) { if (e.status === 401) return null; return session.user || null; }   // offline: keep the saved user
    },
    async login(username, password) {
      const j = await call('POST', '/api/login', { username, password });
      save({ token: j.token, user: j.user });
      return { user: j.user, first: !!j.first };
    },
    logout() { signOut(); },
  };

  /* ---- live data by polling ---- */
  const subs = new Set();       // {col, id|null, cb, last}
  let timer = null, writes = 0, inFlight = false, again = false, soon = null;
  // several listeners added in a row share one request
  const pollSoon = () => { clearTimeout(soon); soon = setTimeout(poll, 0); };

  function snapshotFor(sub, docs) {
    if (sub.id === null) {
      const list = Object.entries(docs || {}).map(([id, d]) => ({ id, exists: true, data: () => d }));
      return { docs: list, metadata: { fromCache: false } };
    }
    const d = docs ? docs[sub.id] : undefined;
    return { exists: d !== undefined, data: () => d, metadata: { fromCache: false } };
  }

  async function poll() {
    if (!subs.size || !session?.token) return;
    if (inFlight) { again = true; return; }
    inFlight = true;
    const started = writes;
    try {
      const cols = [...new Set([...subs].map(s => s.col))];
      const j = await call('GET', '/api/sync?' + cols.map(c => 'c=' + encodeURIComponent(c)).join('&'));
      if (started !== writes) return;   // a write happened meanwhile: this answer may be older than it
      for (const s of subs) {
        const docs = j.cols[s.col] || {};
        const key = JSON.stringify(s.id === null ? docs : docs[s.id] ?? null);
        if (key === s.last) continue;
        s.last = key;
        try { s.cb(snapshotFor(s, docs)); } catch (e) { /* listener problem */ }
      }
    } catch (e) {
      for (const s of subs) if (s.err && !s.failed) { s.failed = true; s.err(e); }
    } finally { inFlight = false; if (again) { again = false; pollSoon(); } }
  }

  function schedule() {
    if (timer) return;
    timer = setInterval(() => { if (!document.hidden) poll(); }, POLL_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
  }

  function listen(col, id, cb, err) {
    const s = { col, id, cb, err, last: undefined, failed: false };
    subs.add(s); schedule(); pollSoon();
    return () => subs.delete(s);
  }

  const split = path => { const i = path.lastIndexOf('/'); return { col: path.slice(0, i), id: path.slice(i + 1) }; };
  async function write(fn) {
    writes++;
    try { return await fn(); } finally { writes++; setTimeout(poll, 150); }
  }
  const docRef = path => ({
    onSnapshot: (cb, err) => { const { col, id } = split(path); return listen(col, id, cb, err); },
    set: data => write(() => call('PUT', '/api/doc', { path, data })),
    delete: () => write(() => call('DELETE', '/api/doc?path=' + encodeURIComponent(path))),
  });
  const db = {
    collection: col => ({
      onSnapshot: (cb, err) => listen(col, null, cb, err),
      doc: id => docRef(col + '/' + id),
    }),
    doc: docRef,
  };

  const assets = {
    async upload(blob) { return call('POST', '/api/blob', blob, true); },
    async delete(id) { return call('DELETE', '/api/blob?id=' + encodeURIComponent(id)); },
  };

  return { db, assets, auth };
}
