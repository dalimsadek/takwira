// Real matches that were played, and the friends' votes after each one.
//
//   matches/<mid>          { n, date, a:[ids], b:[ids], w:[ids], na, nb, excluded:[ids], ts }
//                          a, b = the two teams, w = watchers. Everyone in a, b or w votes, except "excluded".
//   votes/<mid>__<voter>   { mid, by, r:{ id: score }, gk: id, def: id, c:{ id: comment }, ts }
//                          r = his rating of each player out of 10 (never himself), gk / def = his pick,
//                          c = optional private comments: the server gives each one only to the player it is about,
//                          without the author, once the match is over (virtual collection "inbox": { mid, to, text }).
//
// Results show only when every voter has voted. On the own backend the server hides other people's
// votes until then (it sends {mid, by, done:true} only).

export const SCORES = [];
for (let v = 1; v <= 9.5; v += 0.5) SCORES.push(v);
SCORES.push(9.9);                       // top of the scale is 9.9
export const snap = v => {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return SCORES.reduce((b, s) => Math.abs(s - n) < Math.abs(b - n) ? s : b, SCORES[0]);
};

export const voteId = (mid, by) => `${mid}__${by}`;
const ids = x => Array.isArray(x) ? x.filter(v => typeof v === 'string') : [];

export function cleanMatch(o, id) {
  return {
    id, n: Number(o.n) || 0, date: String(o.date || ''), ts: Number(o.ts) || 0,
    a: ids(o.a), b: ids(o.b), w: ids(o.w), excluded: ids(o.excluded),
    na: String(o.na || ''), nb: String(o.nb || ''),
  };
}
export const playersOf = m => [...m.a, ...m.b];
export const votersOf = m => [...new Set([...m.a, ...m.b, ...m.w])].filter(id => !m.excluded.includes(id));

/** Who each voter rates: every player of the match except himself. */
export const targetsFor = (m, by) => playersOf(m).filter(id => id !== by);

/** Everything about one match: who voted, and the results once all have. */
export function results(m, votes) {
  const voters = votersOf(m), plays = playersOf(m);
  const mine = new Map();
  for (const v of votes) if (v.mid === m.id && voters.includes(v.by)) mine.set(v.by, v);
  const done = voters.filter(id => mine.has(id));
  const complete = voters.length > 0 && done.length === voters.length;
  const out = { voters, done, waiting: voters.filter(id => !mine.has(id)), complete, votes: mine, rank: [], motm: null, gk: null, def: null };
  if (!complete) return out;

  const gkV = {}, defV = {};
  const rows = plays.map(id => {
    const s = [];
    for (const v of mine.values()) {
      if (v.by === id) continue;
      const x = v.r && Number(v.r[id]);
      if (Number.isFinite(x) && x > 0) s.push(x);
    }
    return { id, avg: s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length * 10) / 10 : null, n: s.length };
  });
  for (const v of mine.values()) {
    if (v.gk && plays.includes(v.gk) && v.gk !== v.by) gkV[v.gk] = (gkV[v.gk] || 0) + 1;
    if (v.def && plays.includes(v.def) && v.def !== v.by) defV[v.def] = (defV[v.def] || 0) + 1;
  }
  const avgOf = id => rows.find(r => r.id === id)?.avg ?? 0;
  out.rank = rows.filter(r => r.avg != null).sort((x, y) => y.avg - x.avg || x.id.localeCompare(y.id))
    .map((r, i) => ({ ...r, pos: i + 1, gkVotes: gkV[r.id] || 0, defVotes: defV[r.id] || 0 }));
  const best = tally => {
    const list = Object.entries(tally);
    if (!list.length) return null;
    list.sort((x, y) => y[1] - x[1] || avgOf(y[0]) - avgOf(x[0]));
    return { id: list[0][0], votes: list[0][1] };
  };
  out.motm = out.rank[0] || null;
  out.gk = best(gkV);
  out.def = best(defV);
  return out;
}

/** Per player, over all finished matches: average rating, matches, man of the match, best keeper / defender,
 *  plus his match-by-match history (oldest first) and where he was for every match (played / watched / absent). */
export function playerStats(matches, votes) {
  const st = new Map();
  const get = id => { if (!st.has(id)) st.set(id, { sum: 0, n: 0, motm: 0, gk: 0, def: 0, w: 0, hist: [], seen: [] }); return st.get(id); };
  const chrono = matches.slice().sort((x, y) => x.n - y.n);
  for (const m of chrono) {
    const r = results(m, votes);
    for (const id of m.w) get(id).w++;
    for (const id of [...m.a, ...m.b, ...m.w]) get(id).seen.push(m.n);
    if (!r.complete) continue;
    for (const row of r.rank) {
      const s = get(row.id), side = m.a.includes(row.id) ? 'a' : 'b';
      s.sum += row.avg; s.n++;
      s.hist.push({
        mid: m.id, n: m.n, date: m.date, avg: row.avg, pos: row.pos, of: r.rank.length, side,
        mates: m[side].filter(x => x !== row.id),
        motm: r.motm?.id === row.id, gk: r.gk?.id === row.id, def: r.def?.id === row.id,
      });
    }
    if (r.motm) get(r.motm.id).motm++;
    if (r.gk) get(r.gk.id).gk++;
    if (r.def) get(r.def.id).def++;
  }
  const total = chrono.map(m => m.n);
  const out = new Map();
  for (const [id, s] of st) out.set(id, { peer: s.n ? Math.round(s.sum / s.n * 10) / 10 : null, n: s.n, motm: s.motm, gk: s.gk, def: s.def, w: s.w, hist: s.hist, seen: s.seen, all: total });
  return out;
}

/** Live list of matches and votes, from the shared database or this browser. */
export class MatchStore {
  constructor(caps, { onChange, onProblem }) {
    this.db = caps.db;
    this.mode = caps.db ? 'db' : 'local';
    this.matches = [];
    this.votes = [];
    this.inbox = [];          // comments written to me (own backend only; the server keeps them anonymous)
    this.auth = !!caps.auth;
    this.ready = false;
    this.onChange = onChange;
    this.onProblem = onProblem;
    this._unsubs = [];
  }

  start() {
    if (this.mode === 'local') { this._loadLocal(); this.ready = true; this.onChange(); return; }
    let got = 0;
    const seen = () => { if (++got >= 2) this.ready = true; };
    this._unsubs.push(this.db.collection('matches').onSnapshot(snap => {
      this.matches = snap.docs.filter(d => d.exists).map(d => cleanMatch(d.data() || {}, d.id)).sort((x, y) => y.n - x.n);
      seen(); this.onChange();
    }, () => { seen(); this.onChange(); }));
    this._unsubs.push(this.db.collection('votes').onSnapshot(snap => {
      this.votes = snap.docs.filter(d => d.exists).map(d => ({ ...(d.data() || {}), _id: d.id }));
      seen(); this.onChange();
    }, () => { seen(); this.onChange(); }));
    if (this.auth) this._unsubs.push(this.db.collection('inbox').onSnapshot(snap => {
      this.inbox = snap.docs.filter(d => d.exists).map(d => d.data() || {}).filter(x => x.text);
      this.onChange();
    }, () => {}));
  }
  stop() { this._unsubs.forEach(u => { try { u(); } catch (e) { /* ignore */ } }); this._unsubs = []; }

  byId(mid) { return this.matches.find(m => m.id === mid) || null; }
  nextNumber() { return this.matches.reduce((n, m) => Math.max(n, m.n), 0) + 1; }
  voteOf(mid, by) { return this.votes.find(v => v.mid === mid && v.by === by) || null; }

  async saveMatch(m) {
    const body = { ...m }; delete body.id;
    const i = this.matches.findIndex(x => x.id === m.id);
    if (i < 0) this.matches.push(m); else this.matches[i] = m;
    this.matches.sort((x, y) => y.n - x.n); this.onChange();
    await this._do(() => this.db.collection('matches').doc(m.id).set(body));
  }
  async removeMatch(mid) {
    const gone = this.votes.filter(v => v.mid === mid);
    this.matches = this.matches.filter(m => m.id !== mid);
    this.votes = this.votes.filter(v => v.mid !== mid); this.onChange();
    await this._do(async () => {
      for (const v of gone) await this.db.collection('votes').doc(voteId(v.mid, v.by)).delete();
      await this.db.collection('matches').doc(mid).delete();
    });
  }
  async saveVote(v) {
    const doc = { ...v }; delete doc._id;
    const i = this.votes.findIndex(x => x.mid === v.mid && x.by === v.by);
    if (i < 0) this.votes.push(doc); else this.votes[i] = doc;
    this.onChange();
    return this._do(() => this.db.collection('votes').doc(voteId(v.mid, v.by)).set(doc));
  }
  async removeVote(mid, by) {
    this.votes = this.votes.filter(v => !(v.mid === mid && v.by === by)); this.onChange();
    await this._do(() => this.db.collection('votes').doc(voteId(mid, by)).delete());
  }

  async _do(fn) {
    if (this.mode === 'local') { this._saveLocal(); return true; }
    try { await fn(); return true; } catch (e) { this.onProblem(e); return false; }
  }
  _loadLocal() {
    try {
      const s = JSON.parse(localStorage.getItem('kora-team-draw.matches') || 'null');
      if (s) { this.matches = (s.matches || []).map(m => cleanMatch(m, m.id)).sort((x, y) => y.n - x.n); this.votes = s.votes || []; }
    } catch (e) { /* no storage */ }
  }
  _saveLocal() {
    try { localStorage.setItem('kora-team-draw.matches', JSON.stringify({ matches: this.matches, votes: this.votes })); } catch (e) { this.onProblem(e); }
  }
}
