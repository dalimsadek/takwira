// Saving and loading for one game: players + the last draw.
// Shared database when available (everyone sees the same squad), browser storage otherwise.
import { rating, hash } from './util.js';
import { safeSrc } from './photos.js';

/** Turn any stored object into a clean player for this game. */
export function normalize(game, o, id) {
  const p = {
    id,
    name: String(o.name || 'Player').slice(0, 28),
    nick: String(o.nick || ''),
    roast: String(o.roast || ''),
    nickAr: String(o.nickAr || ''),
    roastAr: String(o.roastAr || ''),
    av: Number(o.av) || hash(id),
    photo: safeSrc(o.photo),
    photoId: String(o.photoId || ''),
    avatar3d: safeSrc(o.avatar3d),
    avatar3dId: String(o.avatar3dId || ''),
    on: o.on !== false,
    sample: !!o.sample,
    fromRoster: !!o.fromRoster,
    ts: Number(o.ts) || 0,
  };
  for (const s of game.stats) p[s.key] = rating(o[s.key]);
  return p;
}

export class Store {
  constructor(game, caps, { onChange, onProblem }) {
    this.game = game;
    this.db = caps.db;
    this.assets = caps.assets;
    this.mode = caps.db ? 'db' : 'local';
    this.players = [];
    this.byId = new Map();
    this.draw = null;
    this.ready = false;      // something to show
    this.confirmed = false;  // the server answered, so "nothing stored" is really nothing
    this.readOnly = false;
    this.onChange = onChange;
    this.onProblem = onProblem;
    this._unsubs = [];
    this._chains = {};
    this.peer = null;        // Map id → {peer, n, motm, gk, def, w} from the friends' votes (football only)
  }

  /** Attach the friends' ratings to the cards (p.peer out of 10, p.ps = match stats). */
  setPeer(map) { this.peer = map; this._changed(); }

  start() {
    if (this.mode === 'local') { this._loadLocal(); this.ready = this.confirmed = true; this._changed(); return; }
    const paths = this.game.storage;
    const slow = setTimeout(() => { if (!this.ready) { this.ready = true; this.onProblem('slow'); this._changed(); } }, 10000);
    this._unsubs.push(this.db.collection(paths.players).onSnapshot(snap => {
      this.players = snap.docs.filter(d => d.exists).map(d => normalize(this.game, d.data() || {}, d.id));
      if (!snap.metadata.fromCache) this.confirmed = true;
      if (this.confirmed || this.players.length) { this.ready = true; clearTimeout(slow); }
      this._changed();
    }, () => { clearTimeout(slow); this.ready = true; this.onProblem('load'); this._changed(); }));
    this._unsubs.push(this.db.doc(paths.draw).onSnapshot(snap => {
      this.draw = snap.exists ? snap.data() : null;
      this._changed();
    }, () => {}));
  }

  stop() { this._unsubs.forEach(u => { try { u(); } catch (e) { /* ignore */ } }); this._unsubs = []; }

  get playing() { return this.players.filter(p => p.on); }

  async savePlayer(p) {
    this._upsert(p);
    if (this.mode === 'db') {
      const body = { ...p }; delete body.id; delete body.peer; delete body.ps;
      await this._write(p.id, () => this.db.collection(this.game.storage.players).doc(p.id).set(body));
    } else this._saveLocal();
  }

  async removePlayer(p) {
    this.players = this.players.filter(x => x.id !== p.id); this._changed();
    if (this.mode === 'db') await this._write(p.id, () => this.db.collection(this.game.storage.players).doc(p.id).delete());
    else this._saveLocal();
  }

  async saveDraw(d) {
    this.draw = d; this._changed();
    if (this.mode === 'db') await this._write('draw', () => this.db.doc(this.game.storage.draw).set(d));
    else this._saveLocal();
  }

  // ---- internals ----
  _changed() {
    for (const p of this.players) { const s = this.peer && this.peer.get(p.id); p.peer = s && s.peer != null ? s.peer : null; p.ps = s || null; }
    this.byId = new Map(this.players.map(p => [p.id, p]));
    this.onChange();
  }
  _upsert(p) { const i = this.players.findIndex(x => x.id === p.id); if (i < 0) this.players.push(p); else this.players[i] = p; this._changed(); }

  // one write at a time per document
  async _write(key, fn) {
    const run = (this._chains[key] || Promise.resolve()).catch(() => {}).then(fn);
    this._chains[key] = run;
    try { await run; } catch (e) {
      if (e && e.code === 'invalid_argument') { this.readOnly = true; this.onProblem('readonly'); this._changed(); }
      else if (e && e.code === 'quota_exceeded') this.onProblem('full');
      else this.onProblem('write');
    }
  }

  _loadLocal() {
    try {
      const s = JSON.parse(localStorage.getItem(this.game.storage.local) || 'null');
      if (s) { this.players = (s.players || []).map(p => normalize(this.game, p, p.id)); this.draw = s.draw || null; }
    } catch (e) { /* no storage in this browser */ }
  }
  _saveLocal() {
    const players = this.players.map(p => { const q = { ...p }; delete q.peer; delete q.ps; return q; });
    try { localStorage.setItem(this.game.storage.local, JSON.stringify({ players, draw: this.draw })); }
    catch (e) { this.onProblem('local'); }
  }
}
